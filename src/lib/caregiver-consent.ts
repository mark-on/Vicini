"use client";

export interface CaregiverConsentScopes {
  caregiverAccessEnabled: boolean;
  shareUpcomingEvents: boolean;
  shareConnectionsCount: boolean;
  shareInterestsAndPreferences: boolean;
  shareSocialActivityIndex: boolean;
  shareDemoDailySteps: boolean;
  shareActivityNotifications: boolean;
}

export interface CaregiverSuggestedActivity {
  id: string;
  title: string;
  noteIt: string;
  categoryLabel: string;
  suggestedAt: string;
  status: "proposta_inviata";
}

export interface CaregiverNotificationItem {
  id: string;
  kind: "activity_joined" | "new_connection" | "vic_suggestion";
  titleIt: string;
  bodyIt: string;
  timestampLabelIt: string;
  read: boolean;
  requiresScope: keyof CaregiverConsentScopes;
}

export const DEFAULT_CAREGIVER_CONSENT: CaregiverConsentScopes = {
  caregiverAccessEnabled: true,
  shareUpcomingEvents: true,
  shareConnectionsCount: true,
  shareInterestsAndPreferences: true,
  shareSocialActivityIndex: true,
  shareDemoDailySteps: true,
  shareActivityNotifications: true,
};

export const INITIAL_CAREGIVER_NOTIFICATIONS: CaregiverNotificationItem[] = [
  {
    id: "notif_demo_1",
    kind: "activity_joined",
    titleIt: "Maria ha aderito a una nuova attività",
    bodyIt: "Laboratorio creativo di quartiere (prossimi giorni)",
    timestampLabelIt: "Oggi, 09:20 · Dato demo",
    read: false,
    requiresScope: "shareUpcomingEvents",
  },
  {
    id: "notif_demo_2",
    kind: "new_connection",
    titleIt: "Nuova conoscenza nel quartiere",
    bodyIt: "Maria è in contatto con Anna Conti e Giuseppe Bianchi.",
    timestampLabelIt: "Ieri · Dato demo",
    read: true,
    requiresScope: "shareConnectionsCount",
  },
  {
    id: "notif_demo_3",
    kind: "vic_suggestion",
    titleIt: "Suggerimento di Vic",
    bodyIt: "Un piccolo incontro di giardinaggio o ceramica potrebbe interessarle.",
    timestampLabelIt: "Oggi · Suggerimento non vincolante",
    read: true,
    requiresScope: "shareInterestsAndPreferences",
  },
];

const CONSENT_KEY = "vicini_caregiver_consent_v1";
const SUGGESTIONS_KEY = "vicini_caregiver_suggestions_v1";
const NOTIFICATIONS_KEY = "vicini_caregiver_notifications_v1";
const CHANGE_EVENT = "vicini-caregiver-state-change";

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return fallback;
  }
}

function safeReadArray<T>(key: string, fallback: T[]): T[] {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

function emitChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
}

export function readCaregiverConsent(): CaregiverConsentScopes {
  return safeReadJson(CONSENT_KEY, DEFAULT_CAREGIVER_CONSENT);
}

export function writeCaregiverConsent(next: CaregiverConsentScopes): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CONSENT_KEY, JSON.stringify(next));
  emitChange();
}

export function readCaregiverSuggestions(): CaregiverSuggestedActivity[] {
  return safeReadArray<CaregiverSuggestedActivity>(SUGGESTIONS_KEY, []);
}

export function addCaregiverSuggestion(
  item: Omit<CaregiverSuggestedActivity, "id" | "suggestedAt" | "status">,
): CaregiverSuggestedActivity[] {
  const current = readCaregiverSuggestions();
  const created: CaregiverSuggestedActivity = {
    ...item,
    id: `cg_sug_${Date.now()}`,
    suggestedAt: new Date().toISOString(),
    status: "proposta_inviata",
  };
  const next = [created, ...current];
  if (typeof window !== "undefined") {
    window.localStorage.setItem(SUGGESTIONS_KEY, JSON.stringify(next));
    emitChange();
  }
  return next;
}

export function readCaregiverNotifications(): CaregiverNotificationItem[] {
  return safeReadArray(NOTIFICATIONS_KEY, INITIAL_CAREGIVER_NOTIFICATIONS);
}

export function markNotificationRead(id: string): CaregiverNotificationItem[] {
  const current = readCaregiverNotifications();
  const next = current.map((n) => (n.id === id ? { ...n, read: true } : n));
  if (typeof window !== "undefined") {
    window.localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(next));
    emitChange();
  }
  return next;
}

export function markAllNotificationsRead(): CaregiverNotificationItem[] {
  const current = readCaregiverNotifications();
  const next = current.map((n) => ({ ...n, read: true }));
  if (typeof window !== "undefined") {
    window.localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(next));
    emitChange();
  }
  return next;
}

export function subscribeCaregiverState(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => listener();
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}
