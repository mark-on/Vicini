import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, real, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";
import type { AccessibilityTag, AgeRange, DayGroup, InterestTag, Neighborhood, NoveltyPreference, PublicVenueId, SocialActivityPace, TimeSlot, UserRole } from "../contracts/taxonomy";
import type { DailyQuestionDTO } from "../contracts/daily-question";
import type { ConfirmProposalResponse, PersistableProposalRecord } from "../contracts/planner";
import type { CaregiverGrantsMap } from "../contracts/caregiver";

export const users = sqliteTable("users", {
  id: text().primaryKey(),
  email: text().notNull().unique(),
  displayName: text().notNull(),
  role: text().$type<UserRole>().notNull(),
  timezone: text().notNull().default("Europe/Rome"),
  demoNote: text(),
  createdAt: text().notNull(),
});

export const profiles = sqliteTable("user_profiles", {
  userId: text().primaryKey().references(() => users.id, { onDelete: "cascade" }),
  ageRange: text().$type<AgeRange>().notNull(),
  neighborhood: text().$type<Neighborhood>().notNull(),
  bioIt: text().notNull().default(""),
  noveltyPreference: text().$type<NoveltyPreference>().notNull().default("balanced"),
  socialActivityPace: text().$type<SocialActivityPace>().notNull().default("moderate"),
  requiresStepFreeAccess: integer({ mode: "boolean" }).notNull().default(false),
  discoverable: integer({ mode: "boolean" }).notNull().default(false),
  showInEventLists: integer({ mode: "boolean" }).notNull().default(true),
  allowGroupPlanningInterests: integer({ mode: "boolean" }).notNull().default(false),
  allowGroupPlanningAvailability: integer({ mode: "boolean" }).notNull().default(false),
  updatedAt: text().notNull(),
});

export const sessions = sqliteTable("demo_sessions", {
  tokenHash: text().primaryKey(),
  userId: text().notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: text().notNull(),
});

export const venues = sqliteTable("public_venues", {
  id: text().$type<PublicVenueId>().primaryKey(),
  neighborhood: text().$type<Neighborhood>().notNull(),
  venueName: text().notNull(),
  locationLabel: text().notNull(),
  publicLatitude: real().notNull(),
  publicLongitude: real().notNull(),
  accessibilityTags: text({ mode: "json" }).$type<AccessibilityTag[]>().notNull(),
}, (t) => [
  check("venue_latitude", sql`${t.publicLatitude} between -90 and 90`),
  check("venue_longitude", sql`${t.publicLongitude} between -180 and 180`),
]);

export const events = sqliteTable("events", {
  id: text().primaryKey(),
  organizerId: text().notNull().references(() => users.id),
  title: text().notNull(),
  description: text().notNull(),
  categoryTag: text().$type<InterestTag>().notNull(),
  secondaryTags: text({ mode: "json" }).$type<InterestTag[]>().notNull(),
  venueId: text().$type<PublicVenueId>().notNull().references(() => venues.id),
  startsAt: text().notNull(),
  endsAt: text().notNull(),
  maxParticipants: integer().notNull(),
  accessibilityTags: text({ mode: "json" }).$type<AccessibilityTag[]>().notNull(),
  noveltyLevel: text({ enum: ["familiar", "gentle_stretch"] }).notNull().default("familiar"),
  status: text({ enum: ["published", "cancelled"] }).notNull().default("published"),
  createdAt: text().notNull(),
}, (t) => [
  check("event_capacity", sql`${t.maxParticipants} between 2 and 50`),
  check("event_duration", sql`${t.endsAt} > ${t.startsAt} and unixepoch(${t.endsAt}) - unixepoch(${t.startsAt}) <= 43200`),
  index("events_status_start").on(t.status, t.startsAt),
]);

export const participations = sqliteTable("event_participations", {
  eventId: text().notNull().references(() => events.id, { onDelete: "cascade" }),
  userId: text().notNull().references(() => users.id),
  status: text({ enum: ["joined", "left", "attended"] }).notNull(),
  joinedAt: text().notNull(),
  updatedAt: text().notNull(),
}, (t) => [primaryKey({ columns: [t.eventId, t.userId] })]);

export const invitations = sqliteTable("event_invitations", {
  id: text().primaryKey(),
  eventId: text().notNull().references(() => events.id, { onDelete: "cascade" }),
  inviterId: text().notNull().references(() => users.id),
  inviteeId: text().notNull().references(() => users.id),
  status: text({ enum: ["pending", "accepted", "declined"] }).notNull().default("pending"),
  createdAt: text().notNull(),
  respondedAt: text(),
}, (t) => [unique().on(t.eventId, t.inviteeId), index("invitations_recipient").on(t.inviteeId, t.status)]);

export const relationships = sqliteTable("social_relationships", {
  id: text().primaryKey(),
  pairKey: text().notNull().unique(),
  requesterId: text().notNull().references(() => users.id),
  addresseeId: text().notNull().references(() => users.id),
  status: text({ enum: ["pending", "accepted", "declined", "removed"] }).notNull(),
  createdAt: text().notNull(),
  updatedAt: text().notNull(),
}, (t) => [
  check("relationship_distinct", sql`${t.requesterId} <> ${t.addresseeId}`),
  check("relationship_pair", sql`${t.pairKey} = min(${t.requesterId}, ${t.addresseeId}) || ':' || max(${t.requesterId}, ${t.addresseeId})`),
  index("relationships_requester").on(t.requesterId, t.status),
  index("relationships_addressee").on(t.addresseeId, t.status),
]);

export const caregiverRelationships = sqliteTable("caregiver_relationships", {
  id: text().primaryKey(),
  seniorUserId: text().notNull().references(() => users.id, { onDelete: "cascade" }),
  caregiverUserId: text().notNull().references(() => users.id, { onDelete: "cascade" }),
  relationshipLabelIt: text().notNull(),
  status: text({ enum: ["active", "revoked"] }).notNull(),
  grants: text({ mode: "json" }).$type<CaregiverGrantsMap>().notNull(),
  updatedAt: text().notNull(),
  revokedAt: text(),
}, (t) => [
  check("caregiver_relationship_distinct", sql`${t.seniorUserId} <> ${t.caregiverUserId}`),
  unique().on(t.seniorUserId, t.caregiverUserId),
  index("caregiver_relationship_caregiver").on(t.caregiverUserId, t.status),
]);

export const interests = sqliteTable("user_interests", {
  userId: text().notNull().references(() => users.id, { onDelete: "cascade" }),
  tag: text().$type<InterestTag>().notNull(),
  updatedAt: text().notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.tag] })]);

export const interestOverrides = sqliteTable("user_interest_overrides", {
  userId: text().notNull().references(() => users.id, { onDelete: "cascade" }),
  tag: text().$type<InterestTag>().notNull(),
  suppressedAt: text().notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.tag] })]);

export const availabilities = sqliteTable("user_availabilities", {
  userId: text().notNull().references(() => users.id, { onDelete: "cascade" }),
  dayGroup: text().$type<DayGroup>().notNull(),
  timeSlot: text().$type<TimeSlot>().notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.dayGroup, t.timeSlot] })]);

export const questions = sqliteTable("daily_questions", {
  id: text().primaryKey(),
  question: text({ mode: "json" }).$type<DailyQuestionDTO>().notNull(),
  isActive: integer({ mode: "boolean" }).notNull().default(true),
});

export const answers = sqliteTable("daily_question_answers", {
  userId: text().notNull().references(() => users.id, { onDelete: "cascade" }),
  questionId: text().notNull().references(() => questions.id),
  scheduledDate: text().notNull(),
  status: text({ enum: ["answered", "skipped"] }).notNull(),
  selectedOptionId: text(),
  previousOptionId: text(),
  revisionCount: integer().notNull().default(0),
  answeredAt: text().notNull(),
  revisedAt: text(),
}, (t) => [
  primaryKey({ columns: [t.userId, t.scheduledDate] }),
  check("answer_option", sql`(${t.status} = 'answered') = (${t.selectedOptionId} is not null)`),
]);

export const proposals = sqliteTable("planner_proposals", {
  proposalId: text().primaryKey(),
  ownerUserId: text().notNull().references(() => users.id),
  snapshot: text({ mode: "json" }).$type<PersistableProposalRecord>().notNull(),
  status: text({ enum: ["pending", "confirmed"] }).notNull().default("pending"),
  expiresAt: text().notNull(),
  confirmedAt: text(),
  result: text({ mode: "json" }).$type<ConfirmProposalResponse>(),
}, (t) => [index("proposals_expiry").on(t.ownerUserId, t.status, t.expiresAt)]);
