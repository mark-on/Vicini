"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Check,
  Clock,
  MapPin,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Square,
  Users,
  Volume2,
  X,
} from "lucide-react";
import {
  getPublicVenueById,
  PUBLIC_VENUE_PRESETS,
  type ConnectionSummaryDTO,
  type HydratedProposalDTO,
  type NoveltyPreference,
  type ObjectiveType,
  type OrganizationPlanDTO,
  type PreferredDayGroup,
  type PublicVenueId,
  type SocialDiscoveryGoal,
} from "@/contracts";
import { VicMascot } from "@/components/ui/ViciniBrand";
import { ConfirmDialog, ErrorBanner } from "@/components/ui/Primitives";
import { ProposalCard } from "./ProposalCard";
import { viciniApi, ViciniApiError } from "@/lib/api-client";
import { EVENT_CREATION_DATE_MESSAGE, minimumEventDate } from "@/lib/event-date";
import { routeVicMessage } from "@/lib/vic-intent";
import {
  addDaysToDateStr,
  applyDraftCorrection,
  buildDraftAssistantReply,
  buildValidatedCreateEventPayload,
  createDraftFromRequest,
  formatDraftDateIt,
  formatEndTimeFromDuration,
  getNextMissingDraftField,
  getPrioritizedPublicVenues,
  getRomeDateParts,
  resolveItalianDate,
  type VicEventDraftState,
} from "@/lib/vic-event-draft";
import {
  formatEventDateTile,
  formatEventTimeRangeIt,
  getNeighborhoodLabel,
} from "@/lib/format";
import { useApp, type VicChatMessage } from "@/components/layout/AppContext";

interface BrowserSpeechRecognitionEvent {
  results: {
    [index: number]: {
      [index: number]: {
        transcript: string;
      };
    };
  };
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

const EMPTY_STARTERS: { label: string; promptText: string }[] = [
  {
    label: "Trova un'attività per me.",
    promptText: "Trova un'attività per me.",
  },
  {
    label: "Vorrei fare nuove conoscenze.",
    promptText: "Vorrei fare nuove conoscenze.",
  },
  {
    label: "Organizza qualcosa con i miei amici.",
    promptText: "Organizza qualcosa con i miei amici.",
  },
];

const QUICK_TIMES = ["10:00", "11:00", "15:00", "16:00", "17:00"] as const;
const DURATION_OPTIONS = [
  { minutes: 60, label: "1 ora" },
  { minutes: 90, label: "1h 30" },
  { minutes: 120, label: "2 ore" },
] as const;
const PARTICIPANT_OPTIONS = [4, 6, 8, 10] as const;

let vicMsgSeq = 0;
function nextVicMessageId(prefix: string): string {
  vicMsgSeq += 1;
  return `${prefix}_${Date.now()}_${vicMsgSeq}`;
}

function getCurrentTimeMs(): number {
  return Date.now();
}

function buildPlanAssistantText(plan: OrganizationPlanDTO): string {
  if (plan.proposals.length === 0) {
    return `${plan.overallStrategyIt} Se vuoi, puoi dare un'occhiata anche nella sezione Scopri o Eventi.`;
  }
  return `${plan.overallStrategyIt} Qui sotto trovi ${
    plan.proposals.length === 1 ? "la proposta" : `${plan.proposals.length} proposte`
  }: dimmi pure se vuoi confermarne una o cercarne un'altra.`;
}

function collectShownEventIds(plan: OrganizationPlanDTO): string[] {
  const ids: string[] = [];
  for (const prop of plan.proposals) {
    if (prop.proposalType === "existing_event") {
      ids.push(prop.event.id);
    }
  }
  return ids;
}

function toDraftControl(
  draft: VicEventDraftState,
): VicChatMessage["draftControl"] {
  const missing = getNextMissingDraftField(draft);
  if (missing === "dateStr") return "dateStr";
  if (missing === "startTime") return "startTime";
  if (missing === "venueId") return "venueId";
  if (missing === null && draft.status === "ready_to_confirm") return "confirm";
  return undefined;
}

export function VicAssistantView() {
  const {
    sessionUser,
    vicConversation,
    setVicConversation,
    resetVicConversation,
    refreshCounts,
    showToast,
  } = useApp();

  const [inputText, setInputText] = useState("");
  const [inputSource, setInputSource] = useState<"voice" | "text">("text");
  const [voiceTranscriptPending, setVoiceTranscriptPending] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(
    null,
  );
  const [speechSupported, setSpeechSupported] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [creatingDraft, setCreatingDraft] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connections, setConnections] = useState<ConnectionSummaryDTO[]>([]);
  const [customDateVal, setCustomDateVal] = useState("");
  const [customTimeVal, setCustomTimeVal] = useState("15:00");
  const [lastSubmittedPrompt, setLastSubmittedPrompt] = useState<{
    text: string;
    source: "voice" | "text";
  } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{
    proposal: HydratedProposalDTO;
    stateFingerprint: string;
    isDemo: boolean;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const inFlightRef = useRef(false);
  const lastSubmitRef = useRef<{ text: string; at: number } | null>(null);
  const prevOwnerRef = useRef<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const w = window as unknown as {
        SpeechRecognition?: SpeechRecognitionCtor;
        webkitSpeechRecognition?: SpeechRecognitionCtor;
      };
      setSpeechSupported(
        Boolean(w.SpeechRecognition || w.webkitSpeechRecognition),
      );
    }, 0);
    return () => {
      window.clearTimeout(timer);
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Load accepted acquaintances for the active persona (used in user-directed drafts)
  useEffect(() => {
    if (!sessionUser || sessionUser.role !== "senior") return;
    let cancelled = false;
    viciniApi
      .listConnections()
      .then((res) => {
        if (!cancelled) {
          setConnections(res.data.accepted);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setConnections([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [sessionUser]);

  // Clear local draft & pending audio when active persona changes
  useEffect(() => {
    const currentId = sessionUser?.userId ?? null;
    if (prevOwnerRef.current && prevOwnerRef.current !== currentId) {
      const timer = window.setTimeout(() => {
        recognitionRef.current?.stop();
        setListening(false);
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
        }
        setSpeakingMessageId(null);
        setInputText("");
        setInputSource("text");
        setVoiceTranscriptPending(false);
        setVoiceNotice(null);
        setError(null);
      }, 0);
      prevOwnerRef.current = currentId;
      return () => window.clearTimeout(timer);
    }
    prevOwnerRef.current = currentId;
  }, [sessionUser?.userId]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [inputText]);

  useEffect(() => {
    if (vicConversation.messages.length > 0) {
      threadEndRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "end",
      });
    }
  }, [vicConversation.messages.length, loading, creatingDraft]);

  const isEmpty = vicConversation.messages.length === 0;

  const prioritizedVenues = useMemo(
    () => getPrioritizedPublicVenues(sessionUser?.neighborhood ?? undefined),
    [sessionUser?.neighborhood],
  );

  const quickDateChoices = useMemo(() => {
    const now = new Date();
    const today = getRomeDateParts(now);
    const tomorrow = minimumEventDate(now);
    const dayAfter = addDaysToDateStr(today.dateStr, 2);
    const saturday = resolveItalianDate("sabato", now) ?? dayAfter;
    const sunday = resolveItalianDate("domenica", now) ?? dayAfter;
    const seen = new Set<string>();
    const list: { label: string; dateStr: string }[] = [];
    for (const item of [
      { label: "Domani", dateStr: tomorrow },
      { label: "Dopodomani", dateStr: dayAfter },
      { label: "Sabato", dateStr: saturday },
      { label: "Domenica", dateStr: sunday },
    ]) {
      if (!seen.has(item.dateStr)) {
        seen.add(item.dateStr);
        list.push(item);
      }
    }
    return list;
  }, []);

  const lastDraftControlMsgId = useMemo(() => {
    for (let i = vicConversation.messages.length - 1; i >= 0; i -= 1) {
      if (vicConversation.messages[i]?.draftControl) {
        return vicConversation.messages[i]!.id;
      }
    }
    return null;
  }, [vicConversation.messages]);

  function stopSpeaking() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
  }

  function speakText(messageId: string, text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "it-IT";
      utterance.rate = 0.95;
      utterance.onstart = () => setSpeakingMessageId(messageId);
      utterance.onend = () => setSpeakingMessageId(null);
      utterance.onerror = () => setSpeakingMessageId(null);
      setSpeakingMessageId(messageId);
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeakingMessageId(null);
    }
  }

  function appendMessages(
    newMsgs: VicChatMessage[],
    autoSpeakReply: { id: string; text: string } | null = null,
    nextDraft?: VicEventDraftState | null,
  ) {
    setVicConversation((prev) => ({
      ...prev,
      ...(nextDraft !== undefined ? { activeEventDraft: nextDraft } : {}),
      messages: [...prev.messages, ...newMsgs],
    }));
    if (autoSpeakReply) {
      speakText(autoSpeakReply.id, autoSpeakReply.text);
    }
  }

  function applyInlineDraftPatch(
    patch: Partial<VicEventDraftState>,
    userEcho?: string,
  ) {
    const current = vicConversation.activeEventDraft;
    if (!current || current.status === "created" || creatingDraft) return;
    setError(null);
    if (patch.dateStr && patch.dateStr < minimumEventDate()) {
      setError(EVENT_CREATION_DATE_MESSAGE);
      return;
    }

    const updated: VicEventDraftState = {
      ...current,
      ...patch,
      status: "collecting",
    };
    const missing = getNextMissingDraftField(updated);
    updated.status = missing ? "collecting" : "ready_to_confirm";

    // If user is simply toggling duration/participants/invitees on the ready summary card,
    // update in place without adding redundant chat noise!
    if (!userEcho && current.status === "ready_to_confirm" && !missing) {
      setVicConversation((prev) => ({
        ...prev,
        activeEventDraft: updated,
      }));
      return;
    }

    const replyText = buildDraftAssistantReply(updated, {
      wasCorrection: current.status === "ready_to_confirm",
    });
    const replyId = nextVicMessageId("vic_draft");
    const newMsgs: VicChatMessage[] = [];
    if (userEcho) {
      newMsgs.push({
        id: nextVicMessageId("vic_usr"),
        role: "user",
        inputSource: "text",
        textIt: userEcho,
      });
    }
    newMsgs.push({
      id: replyId,
      role: "assistant",
      textIt: replyText,
      draftControl: toDraftControl(updated),
    });

    appendMessages(newMsgs, null, updated);
  }

  async function handleCreateDraftEvent() {
    const draft = vicConversation.activeEventDraft;
    if (!draft || draft.status !== "ready_to_confirm" || creatingDraft) return;

    const validated = buildValidatedCreateEventPayload(draft);
    if (!validated.ok) {
      setError(validated.errorIt);
      return;
    }

    setCreatingDraft(true);
    setError(null);

    try {
      const res = await viciniApi.createEvent(validated.payload);
      const created = res.data.event;
      const tile = formatEventDateTile(created.startsAt);
      const timeRange = formatEventTimeRangeIt(created.startsAt, created.endsAt);
      const invNote =
        res.data.invitationsCreated > 0
          ? ` Ho inviato ${res.data.invitationsCreated} ${
              res.data.invitationsCreated === 1 ? "invito" : "inviti"
            } alle conoscenze scelte.`
          : "";
      const demoNote = res.isDemoFallback
        ? " (Modalità demo locale con dati sintetici.)"
        : "";
      const outcomeText = `Ho creato l'evento "${created.title}" presso ${created.venueName}, ${tile.weekday} ${tile.dayMonth} (${timeRange}).${invNote} Lo trovi subito nella sezione Eventi.${demoNote}`;
      const outcomeId = nextVicMessageId("vic_created");

      setVicConversation((prev) => ({
        ...prev,
        activeEventDraft: null,
        messages: [
          ...prev.messages,
          {
            id: outcomeId,
            role: "assistant",
            textIt: outcomeText,
            showEventsLink: true,
          },
        ],
      }));

      showToast(
        res.isDemoFallback
          ? `Evento "${created.title}" creato (modalità demo locale)!`
          : `Evento "${created.title}" creato con successo!`,
        "success",
      );
      await refreshCounts();
    } catch (err) {
      const msg =
        err instanceof ViciniApiError
          ? err.message
          : "Impossibile creare l'evento al momento. Controlla i dati e riprova.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setCreatingDraft(false);
    }
  }

  async function executePlannerTurn(
    userMsg: VicChatMessage,
    voiceOriginated: boolean,
    params: {
      objectiveType: ObjectiveType;
      socialGoal?: SocialDiscoveryGoal;
      noveltyOverride?: NoveltyPreference;
      preferredDayGroup?: PreferredDayGroup;
      strictTimeConstraint?: boolean;
      excludeIds?: string[];
    },
  ) {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setLoading(true);
    setError(null);

    // Starting an LLM recommendation turn clears any abandoned event draft
    appendMessages([userMsg], null, null);

    try {
      const res = await viciniApi.organize({
        objective: {
          objectiveType: params.objectiveType,
          ...(params.socialGoal ? { socialGoal: params.socialGoal } : {}),
          ...(params.noveltyOverride
            ? { noveltyOverride: params.noveltyOverride }
            : {}),
          preferredDayGroup: params.preferredDayGroup ?? "any",
          strictTimeConstraint: params.strictTimeConstraint ?? false,
          maxSelections: 3,
        },
        ...(params.excludeIds && params.excludeIds.length > 0
          ? { excludeIds: params.excludeIds.slice(0, 20) }
          : {}),
      });

      const assistantText = buildPlanAssistantText(res.data);
      const assistantId = nextVicMessageId("vic_asst");
      const shownIds = collectShownEventIds(res.data);

      setVicConversation((prev) => ({
        ...prev,
        activeEventDraft: null,
        activeObjective: params.objectiveType,
        activeSocialGoal: params.socialGoal,
        activeNovelty: params.noveltyOverride,
        activePreferredDayGroup: params.preferredDayGroup ?? "any",
        activeStrictTimeConstraint: params.strictTimeConstraint ?? false,
        excludedEventIds: Array.from(
          new Set([...(params.excludeIds ?? prev.excludedEventIds), ...shownIds]),
        ).slice(0, 20),
        messages: [
          ...prev.messages,
          {
            id: assistantId,
            role: "assistant",
            textIt: assistantText,
            plan: res.data,
            planIsDemo: res.isDemoFallback,
            showEventsLink: res.data.proposals.length === 0,
            showScopriLink: res.data.proposals.length === 0,
          },
        ],
      }));

      if (voiceOriginated) {
        speakText(assistantId, assistantText);
      }
    } catch (err) {
      const msg =
        err instanceof ViciniApiError
          ? err.message
          : "Non riesco a preparare una proposta in questo momento. Riprova.";
      setError(msg);
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }

  async function handleSubmitUtterance(
    rawText: string,
    source: "voice" | "text",
  ) {
    const trimmed = rawText.trim();
    if (!trimmed || inFlightRef.current || creatingDraft) return;

    // Prevent rapid duplicate submissions
    const now = getCurrentTimeMs();
    if (
      lastSubmitRef.current &&
      lastSubmitRef.current.text === trimmed &&
      now - lastSubmitRef.current.at < 800
    ) {
      return;
    }
    lastSubmitRef.current = { text: trimmed, at: now };

    const voiceOriginated = source === "voice";
    setLastSubmittedPrompt({ text: trimmed, source });
    setInputText("");
    setInputSource("text");
    setVoiceTranscriptPending(false);
    setVoiceNotice(null);
    setError(null);

    const userMsg: VicChatMessage = {
      id: nextVicMessageId("vic_usr"),
      role: "user",
      inputSource: source,
      textIt: trimmed,
    };

    const hasActivePlan = vicConversation.messages.some((m) => Boolean(m.plan));
    const hasActiveEventDraft = Boolean(
      vicConversation.activeEventDraft &&
        vicConversation.activeEventDraft.status !== "created",
    );
    const routed = routeVicMessage(trimmed, hasActivePlan, hasActiveEventDraft);

    if (routed.intentKind === "out_of_domain") {
      const replyId = nextVicMessageId("vic_asst");
      appendMessages(
        [
          userMsg,
          {
            id: replyId,
            role: "assistant",
            textIt: routed.replyIt,
          },
        ],
        voiceOriginated ? { id: replyId, text: routed.replyIt } : null,
      );
      return;
    }

    if (routed.intentKind === "app_help") {
      const replyId = nextVicMessageId("vic_asst");
      appendMessages(
        [
          userMsg,
          {
            id: replyId,
            role: "assistant",
            textIt: routed.replyIt,
            showScopriLink: true,
            showEventsLink: true,
            showProfiloLink: true,
          },
        ],
        voiceOriginated ? { id: replyId, text: routed.replyIt } : null,
      );
      return;
    }

    if (routed.intentKind === "clarification_needed") {
      const replyId = nextVicMessageId("vic_asst");
      appendMessages(
        [
          userMsg,
          {
            id: replyId,
            role: "assistant",
            textIt: routed.replyIt,
          },
        ],
        voiceOriginated ? { id: replyId, text: routed.replyIt } : null,
      );
      return;
    }

    if (routed.intentKind === "explain_proposals") {
      const lastPlanMsg = [...vicConversation.messages]
        .reverse()
        .find((m) => m.plan && m.plan.proposals.length > 0);
      const replyText = lastPlanMsg?.plan
        ? lastPlanMsg.plan.proposals
            .map((p) => {
              const title =
                p.proposalType === "existing_event"
                  ? p.event.title
                  : p.activityDraft.title;
              return `${title}: ${p.reasonsIt.join(" ")}`;
            })
            .join(" ")
        : "Chiedimi pure di trovare un evento o organizzare un incontro: ti mostrerò subito i motivi di ogni proposta.";
      const replyId = nextVicMessageId("vic_asst");
      appendMessages(
        [
          userMsg,
          {
            id: replyId,
            role: "assistant",
            textIt: replyText,
          },
        ],
        voiceOriginated ? { id: replyId, text: replyText } : null,
      );
      return;
    }

    if (routed.intentKind === "refine_previous") {
      if (routed.repeatLast) {
        const lastAssistant = [...vicConversation.messages]
          .reverse()
          .find((m) => m.role === "assistant");
        const repeatText =
          lastAssistant?.textIt ??
          "Ciao! Come posso aiutarti oggi? Puoi chiedermi di trovare un evento, fare nuove conoscenze o creare un incontro.";
        const replyId = nextVicMessageId("vic_asst");
        appendMessages(
          [
            userMsg,
            {
              id: replyId,
              role: "assistant",
              textIt: repeatText,
            },
          ],
          { id: replyId, text: repeatText },
        );
        return;
      }

      if (routed.unsupportedReplyIt) {
        const replyId = nextVicMessageId("vic_asst");
        appendMessages(
          [
            userMsg,
            {
              id: replyId,
              role: "assistant",
              textIt: routed.unsupportedReplyIt,
              showProfiloLink: routed.unsupportedReason === "time_of_day",
              showScopriLink: true,
            },
          ],
          voiceOriginated
            ? { id: replyId, text: routed.unsupportedReplyIt }
            : null,
        );
        return;
      }

      const targetObjective =
        vicConversation.activeObjective ?? "discover_activities";
      let nextSocialGoal = vicConversation.activeSocialGoal;
      let nextNovelty = vicConversation.activeNovelty;
      let nextDayGroup = vicConversation.activePreferredDayGroup;
      let nextStrictTime = vicConversation.activeStrictTimeConstraint;
      let nextExcludes = vicConversation.excludedEventIds;

      if (routed.refinement === "calmer_or_familiar") {
        nextNovelty = "familiar";
        nextExcludes = [];
      } else if (routed.refinement === "more_exploratory") {
        nextNovelty = "exploratory";
        nextExcludes = [];
      } else if (routed.refinement === "weekend") {
        nextDayGroup = "weekend";
        nextStrictTime = true;
        nextExcludes = [];
      } else if (routed.refinement === "weekday") {
        nextDayGroup = "weekday";
        nextStrictTime = true;
        nextExcludes = [];
      } else if (routed.refinement === "any_day") {
        nextDayGroup = "any";
        nextStrictTime = false;
        nextExcludes = [];
      } else if (
        routed.refinement === "another_activity" &&
        !vicConversation.activeObjective
      ) {
        nextSocialGoal = "balanced_activities";
        nextExcludes = [];
      }

      await executePlannerTurn(userMsg, voiceOriginated, {
        objectiveType: targetObjective,
        socialGoal: nextSocialGoal,
        noveltyOverride: nextNovelty,
        preferredDayGroup: nextDayGroup,
        strictTimeConstraint: nextStrictTime,
        excludeIds: nextExcludes,
      });
      return;
    }

    // Workflow B: User-directed conversational event creation
    if (routed.workflow === "user_event_draft") {
      if (routed.draftAction === "cancel") {
        const cancelText =
          "Va bene, ho annullato la bozza. Dimmi pure se vuoi creare un altro evento o cercare un'attività.";
        const replyId = nextVicMessageId("vic_draft");
        appendMessages(
          [
            userMsg,
            {
              id: replyId,
              role: "assistant",
              textIt: cancelText,
            },
          ],
          voiceOriginated ? { id: replyId, text: cancelText } : null,
          null,
        );
        return;
      }

      if (routed.draftAction === "start") {
        const { draft, rejectedPrivateVenue, rejectedDate } = createDraftFromRequest(
          trimmed,
          connections,
        );
        const replyText = rejectedDate
          ? EVENT_CREATION_DATE_MESSAGE
          : buildDraftAssistantReply(draft, { rejectedPrivateVenue });
        const replyId = nextVicMessageId("vic_draft");
        appendMessages(
          [
            userMsg,
            {
              id: replyId,
              role: "assistant",
              textIt: replyText,
              draftControl: toDraftControl(draft),
            },
          ],
          voiceOriginated ? { id: replyId, text: replyText } : null,
          draft,
        );
        return;
      }

      // draftAction === "update"
      const currentDraft = vicConversation.activeEventDraft;
      if (currentDraft) {
        const { draft: updatedDraft, updated, rejectedPrivateVenue, rejectedDate } =
          applyDraftCorrection(currentDraft, trimmed, connections);

        if (updated || rejectedPrivateVenue || rejectedDate) {
          const replyText = rejectedDate
            ? EVENT_CREATION_DATE_MESSAGE
            : buildDraftAssistantReply(updatedDraft, { rejectedPrivateVenue, wasCorrection: true });
          const replyId = nextVicMessageId("vic_draft");
          appendMessages(
            [
              userMsg,
              {
                id: replyId,
                role: "assistant",
                textIt: replyText,
                draftControl: toDraftControl(updatedDraft),
              },
            ],
            voiceOriginated ? { id: replyId, text: replyText } : null,
            updatedDraft,
          );
          return;
        }

        const missing = getNextMissingDraftField(currentDraft);
        const hintText =
          missing === "dateStr"
            ? "Non ho riconosciuto il giorno. Puoi scrivere ad esempio 'domani' o 'domenica', oppure sceglierlo qui sotto."
            : missing === "startTime"
              ? "Non ho riconosciuto l'orario. Puoi scrivere ad esempio 'alle 15' o 'alle 16:30', oppure sceglierlo qui sotto."
              : missing === "venueId"
                ? "Scegli uno dei luoghi pubblici qui sotto, oppure dimmi il nome di un parco o centro civico del quartiere."
                : "Se va tutto bene tocca 'Crea evento', oppure dimmi cosa cambiare (per esempio orario, giorno, luogo o partecipanti).";
        const replyId = nextVicMessageId("vic_draft");
        appendMessages(
          [
            userMsg,
            {
              id: replyId,
              role: "assistant",
              textIt: hintText,
              draftControl: toDraftControl(currentDraft),
            },
          ],
          voiceOriginated ? { id: replyId, text: hintText } : null,
        );
        return;
      }
      return;
    }

    // Workflow A: Generic LLM Organizer request
    await executePlannerTurn(userMsg, voiceOriginated, {
      objectiveType: routed.objectiveType,
      socialGoal: routed.socialGoal,
      noveltyOverride: routed.noveltyOverride,
      preferredDayGroup: routed.preferredDayGroup ?? "any",
      strictTimeConstraint: routed.strictTimeConstraint ?? false,
      excludeIds: [],
    });
  }

  function handleMicClick() {
    setVoiceNotice(null);

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    stopSpeaking();

    if (typeof window === "undefined") return;
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!Ctor) {
      setVoiceNotice(
        "La dettatura vocale non è disponibile in questo browser. Puoi scrivere il tuo messaggio qui sotto.",
      );
      window.setTimeout(() => textareaRef.current?.focus(), 40);
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.lang = "it-IT";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript?.trim() ?? "";
        setListening(false);
        if (transcript) {
          setInputText(transcript);
          setInputSource("voice");
          setVoiceTranscriptPending(true);
          window.setTimeout(() => textareaRef.current?.focus(), 40);
        }
      };

      recognition.onerror = () => {
        setListening(false);
        setVoiceNotice(
          "Non sono riuscito a sentire bene. Riprova oppure scrivi qui sotto.",
        );
      };

      recognition.onend = () => {
        setListening(false);
      };

      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setVoiceNotice(
        "Microfono non disponibile al momento. Puoi scrivere qui sotto.",
      );
      window.setTimeout(() => textareaRef.current?.focus(), 40);
    }
  }

  function handleComposerSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!inputText.trim() || loading || creatingDraft) return;
    void handleSubmitUtterance(inputText, inputSource);
  }

  async function handleConfirmProposal() {
    if (!pendingConfirm || confirmBusy) return;
    setConfirmBusy(true);
    setError(null);

    try {
      const res = await viciniApi.confirmProposal(
        pendingConfirm.proposal.proposalId,
        {
          stateFingerprint: pendingConfirm.stateFingerprint,
        },
      );
      const demoNote = res.isDemoFallback
        ? " (Modalità demo locale con dati sintetici.)"
        : "";
      let outcomeText = "Proposta confermata con successo!";
      if (res.data.action === "join_event") {
        outcomeText = res.data.idempotentReplay
          ? `La tua partecipazione era già confermata in Eventi.${demoNote}`
          : `Partecipazione confermata! Trovi questo appuntamento nella sezione Eventi.${demoNote}`;
      } else {
        outcomeText = `Ho creato l'evento "${res.data.createdEvent.event.title}" e inviato ${res.data.invitations.length} inviti ai tuoi amici.${demoNote}`;
      }

      const outcomeId = nextVicMessageId("vic_confirm");
      setVicConversation((prev) => ({
        ...prev,
        confirmedIds: {
          ...prev.confirmedIds,
          [pendingConfirm.proposal.proposalId]: true,
        },
        messages: [
          ...prev.messages,
          {
            id: outcomeId,
            role: "assistant",
            textIt: outcomeText,
            showEventsLink: true,
          },
        ],
      }));

      showToast(outcomeText, "success");
      await refreshCounts();
    } catch (err) {
      const msg =
        err instanceof ViciniApiError
          ? err.message
          : "Impossibile confermare la proposta in questo momento.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setConfirmBusy(false);
      setPendingConfirm(null);
    }
  }

  const activeDraft = vicConversation.activeEventDraft;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Minimal Header: Vic's name + small mascot + new conversation */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E8E4DA] pb-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <VicMascot size="sm" withBadge={false} />
          <h1 className="text-[22px] font-extrabold text-[#0F172A]">Vic</h1>
        </div>

        <button
          type="button"
          onClick={() => {
            recognitionRef.current?.stop();
            setListening(false);
            setSpeakingMessageId(null);
            setInputText("");
            setInputSource("text");
            setVoiceTranscriptPending(false);
            setVoiceNotice(null);
            setError(null);
            resetVicConversation();
          }}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#DFDBD0] bg-white px-3.5 py-2 text-[15px] font-bold text-[#0F172A] hover:bg-[#F3F1EA] cursor-pointer"
        >
          <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Nuova chat</span>
        </button>
      </div>

      {/* Internally scrollable body — cleanly clipped above composer and bottom nav */}
      <div className="flex-1 min-h-0 overflow-y-auto py-3">
        {isEmpty ? (
          <div className="flex min-h-full flex-col items-center justify-center py-2 text-center">
            <div className="rounded-full bg-[#FFF3E3] p-2.5">
              <VicMascot size="md" withBadge={false} />
            </div>

            <h2 className="mt-3 text-[24px] min-[380px]:text-[26px] font-extrabold leading-snug text-[#0F172A]">
              Ciao! Come posso aiutarti oggi?
            </h2>

            <div
              aria-label="Idee per iniziare"
              className="mt-5 flex w-full max-w-md flex-col gap-2.5"
            >
              {EMPTY_STARTERS.map((starter) => (
                <button
                  key={starter.promptText}
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    void handleSubmitUtterance(starter.promptText, "text")
                  }
                  className="min-h-[50px] w-full rounded-2xl border border-[#DFDBD0] bg-white px-4 py-3 text-left text-[17px] min-[380px]:text-[18px] font-semibold text-[#0F172A] shadow-xs hover:border-[#1B5E4A] hover:bg-[#F2FBF5] cursor-pointer disabled:opacity-60"
                >
                  {starter.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <section
            aria-label="Conversazione con Vic"
            role="log"
            aria-live="polite"
            className="space-y-5 pb-3"
          >
            {vicConversation.messages.map((msg) => {
              if (msg.role === "user") {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-3xl rounded-br-md bg-[#E6F6EC] px-4 py-3 text-[#14532D]">
                      <p className="text-[18px] font-semibold leading-relaxed break-words">
                        {msg.textIt}
                      </p>
                    </div>
                  </div>
                );
              }

              const isSpeakingThis = speakingMessageId === msg.id;
              const isLatestDraftMessage =
                Boolean(activeDraft) &&
                activeDraft?.status !== "created" &&
                msg.id === lastDraftControlMsgId;

              return (
                <div key={msg.id} className="flex flex-col items-start space-y-3">
                  <p className="text-[19px] leading-relaxed text-[#1A1A1A] break-words">
                    {msg.textIt}
                  </p>

                  {msg.plan?.decisionSource === "deterministic_fallback" ? (
                    <p className="text-[15px] text-[#57534E]">
                      Proposte scelte in modalità locale guidata.
                    </p>
                  ) : null}

                  {msg.planIsDemo ? (
                    <p className="text-[15px] font-semibold text-[#78350F]">
                      Modalità anteprima locale con dati dimostrativi.
                    </p>
                  ) : null}

                  {/* Workflow A: Validated Event Proposal Cards */}
                  {msg.plan && msg.plan.proposals.length > 0 ? (
                    <div className="w-full space-y-3">
                      {msg.plan.proposals.map((proposal) => (
                        <ProposalCard
                          key={proposal.proposalId}
                          proposal={proposal}
                          confirmed={Boolean(
                            vicConversation.confirmedIds[proposal.proposalId],
                          )}
                          busy={confirmBusy}
                          onRequestConfirm={(p) =>
                            setPendingConfirm({
                              proposal: p,
                              stateFingerprint: msg.plan!.stateFingerprint,
                              isDemo: Boolean(msg.planIsDemo),
                            })
                          }
                        />
                      ))}
                    </div>
                  ) : null}

                  {/* Workflow B: Simple Inline Controls for active event creation draft */}
                  {isLatestDraftMessage && activeDraft ? (
                    <div className="w-full">
                      {msg.draftControl === "dateStr" ? (
                        <div className="space-y-2.5 rounded-3xl border border-[#DFDBD0] bg-white p-4">
                          <div className="flex flex-wrap gap-2">
                            {quickDateChoices.map((choice) => (
                              <button
                                key={choice.dateStr}
                                type="button"
                                onClick={() =>
                                  applyInlineDraftPatch(
                                    { dateStr: choice.dateStr },
                                    choice.label,
                                  )
                                }
                                className="min-h-[46px] rounded-2xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2 text-[16px] font-bold text-[#0F172A] hover:border-[#1B5E4A] hover:bg-[#E6F6EC] cursor-pointer"
                              >
                                {choice.label}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            <label htmlFor="vic-draft-date" className="sr-only">
                              Scegli un&apos;altra data
                            </label>
                            <input
                              id="vic-draft-date"
                              type="date"
                              min={minimumEventDate()}
                              value={customDateVal}
                              onChange={(e) => setCustomDateVal(e.target.value)}
                              className="min-h-[46px] flex-1 rounded-2xl border border-[#CFCBC0] bg-white px-3 text-[16px]"
                            />
                            <button
                              type="button"
                              disabled={customDateVal < minimumEventDate()}
                              onClick={() => {
                                if (!customDateVal) return;
                                applyInlineDraftPatch(
                                  { dateStr: customDateVal },
                                  formatDraftDateIt(customDateVal),
                                );
                              }}
                              className="min-h-[46px] rounded-2xl bg-[#1B5E4A] px-4 text-[16px] font-bold text-white disabled:opacity-45 cursor-pointer"
                            >
                              Conferma data
                            </button>
                          </div>
                        </div>
                      ) : null}

                      {msg.draftControl === "startTime" ? (
                        <div className="space-y-2.5 rounded-3xl border border-[#DFDBD0] bg-white p-4">
                          <div className="flex flex-wrap gap-2">
                            {QUICK_TIMES.map((time) => (
                              <button
                                key={time}
                                type="button"
                                onClick={() =>
                                  applyInlineDraftPatch(
                                    { startTime: time },
                                    `Alle ${time}`,
                                  )
                                }
                                className="min-h-[46px] rounded-2xl border border-[#D4CFC3] bg-[#FAF9F6] px-4 py-2 text-[16px] font-bold text-[#0F172A] hover:border-[#1B5E4A] hover:bg-[#E6F6EC] cursor-pointer"
                              >
                                {time}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            <label htmlFor="vic-draft-time" className="sr-only">
                              Scegli un altro orario
                            </label>
                            <input
                              id="vic-draft-time"
                              type="time"
                              value={customTimeVal}
                              onChange={(e) => setCustomTimeVal(e.target.value)}
                              className="min-h-[46px] flex-1 rounded-2xl border border-[#CFCBC0] bg-white px-3 text-[16px]"
                            />
                            <button
                              type="button"
                              disabled={!customTimeVal}
                              onClick={() => {
                                if (!customTimeVal) return;
                                applyInlineDraftPatch(
                                  { startTime: customTimeVal },
                                  `Alle ${customTimeVal}`,
                                );
                              }}
                              className="min-h-[46px] rounded-2xl bg-[#1B5E4A] px-4 text-[16px] font-bold text-white disabled:opacity-45 cursor-pointer"
                            >
                              Usa orario
                            </button>
                          </div>
                        </div>
                      ) : null}

                      {msg.draftControl === "venueId" ? (
                        <div className="space-y-2.5 rounded-3xl border border-[#DFDBD0] bg-white p-4">
                          <div className="flex flex-col gap-2">
                            {prioritizedVenues.slice(0, 4).map((venue) => (
                              <button
                                key={venue.id}
                                type="button"
                                onClick={() =>
                                  applyInlineDraftPatch(
                                    { venueId: venue.id },
                                    venue.venueName,
                                  )
                                }
                                className="flex min-h-[50px] w-full items-center justify-between gap-2 rounded-2xl border border-[#D8D4C9] bg-[#FAF9F6] px-3.5 py-2.5 text-left hover:border-[#1B5E4A] hover:bg-[#E6F6EC] cursor-pointer"
                              >
                                <span className="min-w-0">
                                  <span className="block text-[16px] font-bold text-[#0F172A]">
                                    {venue.venueName}
                                  </span>
                                  <span className="block text-[14px] text-[#57534E]">
                                    {getNeighborhoodLabel(venue.neighborhood)}
                                  </span>
                                </span>
                                <MapPin
                                  className="h-5 w-5 shrink-0 text-[#1B5E4A]"
                                  aria-hidden="true"
                                />
                              </button>
                            ))}
                          </div>
                          <div>
                            <label
                              htmlFor="vic-draft-venue-select"
                              className="block text-[14px] font-semibold text-[#57534E]"
                            >
                              Altri luoghi pubblici autorizzati
                            </label>
                            <select
                              id="vic-draft-venue-select"
                              defaultValue=""
                              onChange={(e) => {
                                const val = e.target.value as PublicVenueId | "";
                                if (!val) return;
                                const venue = getPublicVenueById(val);
                                applyInlineDraftPatch(
                                  { venueId: val },
                                  venue?.venueName ?? val,
                                );
                              }}
                              className="mt-1 min-h-[46px] w-full rounded-2xl border border-[#CFCBC0] bg-white px-3 text-[16px] font-semibold text-[#0F172A]"
                            >
                              <option value="">Scegli un altro luogo...</option>
                              {PUBLIC_VENUE_PRESETS.map((v) => (
                                <option key={v.id} value={v.id}>
                                  {v.venueName} (
                                  {getNeighborhoodLabel(v.neighborhood)})
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      ) : null}

                      {msg.draftControl === "confirm" &&
                      activeDraft.title &&
                      activeDraft.dateStr &&
                      activeDraft.startTime &&
                      activeDraft.venueId ? (
                        <article
                          aria-label="Riepilogo evento da creare"
                          className="rounded-3xl border-2 border-[#1B5E4A] bg-white p-4 shadow-xs space-y-3.5"
                        >
                          <div className="space-y-1.5">
                            <h3 className="text-[20px] font-extrabold leading-snug text-[#0F172A]">
                              {activeDraft.title}
                            </h3>
                            <p className="flex items-center gap-2 text-[16px] font-semibold text-[#292524]">
                              <Calendar
                                className="h-4 w-4 shrink-0 text-[#1B5E4A]"
                                aria-hidden="true"
                              />
                              <span className="capitalize">
                                {formatDraftDateIt(activeDraft.dateStr)} ·{" "}
                                {activeDraft.startTime} –{" "}
                                {formatEndTimeFromDuration(
                                  activeDraft.dateStr,
                                  activeDraft.startTime,
                                  activeDraft.durationMinutes,
                                )}
                              </span>
                            </p>
                            <p className="flex items-start gap-2 text-[16px] text-[#44403C]">
                              <MapPin
                                className="mt-1 h-4 w-4 shrink-0 text-[#C8470B]"
                                aria-hidden="true"
                              />
                              <span>
                                {getPublicVenueById(activeDraft.venueId)
                                  ?.venueName ?? activeDraft.venueId}
                              </span>
                            </p>
                          </div>

                          {/* Compact inline refinements for duration, participants, accepted acquaintances */}
                          <div className="space-y-2.5 border-t border-[#ECE8DF] pt-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 text-[14px] font-bold text-[#57534E] mr-1">
                                <Clock className="h-4 w-4" aria-hidden="true" />
                                Durata:
                              </span>
                              {DURATION_OPTIONS.map((opt) => {
                                const selected =
                                  activeDraft.durationMinutes === opt.minutes;
                                return (
                                  <button
                                    key={opt.minutes}
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() =>
                                      applyInlineDraftPatch({
                                        durationMinutes: opt.minutes,
                                      })
                                    }
                                    className={`min-h-[38px] rounded-full border px-3 text-[14px] font-bold cursor-pointer ${
                                      selected
                                        ? "border-[#1B5E4A] bg-[#E6F6EC] text-[#14532D]"
                                        : "border-[#D8D4C9] bg-white text-[#292524]"
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 text-[14px] font-bold text-[#57534E] mr-1">
                                <Users className="h-4 w-4" aria-hidden="true" />
                                Posti:
                              </span>
                              {PARTICIPANT_OPTIONS.map((n) => {
                                const selected =
                                  activeDraft.maxParticipants === n;
                                return (
                                  <button
                                    key={n}
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() =>
                                      applyInlineDraftPatch({
                                        maxParticipants: n,
                                      })
                                    }
                                    className={`min-h-[38px] min-w-[42px] rounded-full border px-3 text-[14px] font-bold cursor-pointer ${
                                      selected
                                        ? "border-[#1B5E4A] bg-[#E6F6EC] text-[#14532D]"
                                        : "border-[#D8D4C9] bg-white text-[#292524]"
                                    }`}
                                  >
                                    {n}
                                  </button>
                                );
                              })}
                            </div>

                            {connections.length > 0 ? (
                              <div className="space-y-1.5">
                                <span className="block text-[14px] font-bold text-[#57534E]">
                                  Invita conoscenze (facoltativo):
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {connections.map((conn) => {
                                    const invited =
                                      activeDraft.inviteConnectionIds.includes(
                                        conn.otherUserId,
                                      );
                                    return (
                                      <button
                                        key={conn.otherUserId}
                                        type="button"
                                        aria-pressed={invited}
                                        onClick={() => {
                                          const nextIds = invited
                                            ? activeDraft.inviteConnectionIds.filter(
                                                (id) => id !== conn.otherUserId,
                                              )
                                            : [
                                                ...activeDraft.inviteConnectionIds,
                                                conn.otherUserId,
                                              ];
                                          applyInlineDraftPatch({
                                            inviteConnectionIds: nextIds,
                                          });
                                        }}
                                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 text-[14px] font-bold cursor-pointer ${
                                          invited
                                            ? "border-[#6D28D9] bg-[#EFEAFE] text-[#3B0764]"
                                            : "border-[#D8D4C9] bg-white text-[#292524]"
                                        }`}
                                      >
                                        {invited ? (
                                          <Check
                                            className="h-3.5 w-3.5"
                                            aria-hidden="true"
                                          />
                                        ) : null}
                                        {conn.displayName}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            ) : null}
                          </div>

                          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                            <button
                              type="button"
                              disabled={creatingDraft}
                              onClick={() => void handleCreateDraftEvent()}
                              className="inline-flex min-h-[52px] flex-1 items-center justify-center rounded-2xl bg-[#1B5E4A] px-5 py-2.5 text-[18px] font-bold text-white hover:bg-[#144939] disabled:opacity-60 cursor-pointer"
                            >
                              {creatingDraft ? "Creo l'evento..." : "Crea evento"}
                            </button>
                            <button
                              type="button"
                              disabled={creatingDraft}
                              onClick={() =>
                                void handleSubmitUtterance("Annulla bozza", "text")
                              }
                              className="inline-flex min-h-[52px] items-center justify-center rounded-2xl border border-[#D8D4C9] bg-[#F5F3EC] px-4 py-2.5 text-[16px] font-bold text-[#292524] hover:bg-[#EAE7DD] disabled:opacity-60 cursor-pointer"
                            >
                              Annulla
                            </button>
                          </div>
                        </article>
                      ) : null}
                    </div>
                  ) : null}

                  {/* Discreet replay / stop control + optional contextual links */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (isSpeakingThis) {
                          stopSpeaking();
                        } else {
                          speakText(msg.id, msg.textIt);
                        }
                      }}
                      aria-label={
                        isSpeakingThis
                          ? "Ferma riproduzione"
                          : "Ascolta risposta"
                      }
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 py-1.5 text-[15px] font-semibold text-[#44403C] hover:bg-[#EFECE4] cursor-pointer"
                    >
                      {isSpeakingThis ? (
                        <>
                          <Square className="h-4 w-4 text-[#B91C1C]" />
                          Ferma
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-4 w-4 text-[#1B5E4A]" />
                          Ascolta
                        </>
                      )}
                    </button>

                    {msg.showEventsLink ? (
                      <Link
                        href="/eventi"
                        className="inline-flex min-h-[44px] items-center rounded-full px-3.5 py-1.5 text-[15px] font-bold text-[#1B5E4A] underline underline-offset-4 hover:bg-[#E6F6EC]"
                      >
                        Vai a Eventi
                      </Link>
                    ) : null}
                    {msg.showScopriLink ? (
                      <Link
                        href="/scopri"
                        className="inline-flex min-h-[44px] items-center rounded-full px-3.5 py-1.5 text-[15px] font-bold text-[#1B5E4A] underline underline-offset-4 hover:bg-[#E6F6EC]"
                      >
                        Vai a Scopri
                      </Link>
                    ) : null}
                    {msg.showProfiloLink ? (
                      <Link
                        href="/profilo"
                        className="inline-flex min-h-[44px] items-center rounded-full px-3.5 py-1.5 text-[15px] font-bold text-[#1B5E4A] underline underline-offset-4 hover:bg-[#E6F6EC]"
                      >
                        Vai a Profilo
                      </Link>
                    ) : null}
                  </div>
                </div>
              );
            })}

            {loading ? (
              <p className="text-[18px] font-semibold text-[#57534E]">
                Vic sta cercando le proposte...
              </p>
            ) : null}

            {error ? (
              <ErrorBanner
                message={error}
                onRetry={
                  activeDraft?.status === "ready_to_confirm"
                    ? () => void handleCreateDraftEvent()
                    : lastSubmittedPrompt
                      ? () =>
                          void handleSubmitUtterance(
                            lastSubmittedPrompt.text,
                            lastSubmittedPrompt.source,
                          )
                      : undefined
                }
              />
            ) : null}

            <div ref={threadEndRef} />
          </section>
        )}
      </div>

      {/* Persistent Unified Bottom Message Composer — sibling below scroll area, never covers content */}
      <div className="shrink-0 space-y-2 border-t border-[#ECE8DF] bg-[#FAF9F6] pt-2 pb-1">
        {listening ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between gap-2 rounded-2xl border border-[#FDBA74] bg-[#FFF7ED] px-3.5 py-2 text-[15px] font-bold text-[#9A3412]"
          >
            <span className="flex items-center gap-2">
              <Mic className="h-4 w-4 animate-pulse" aria-hidden="true" />
              Sto ascoltando...
            </span>
            <button
              type="button"
              onClick={handleMicClick}
              className="min-h-[36px] rounded-xl bg-white px-2.5 text-[14px] font-bold text-[#9A3412] border border-[#FDBA74] cursor-pointer"
            >
              Ferma
            </button>
          </div>
        ) : null}

        {speakingMessageId ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between gap-2 rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] px-3.5 py-2 text-[15px] font-bold text-[#14532D]"
          >
            <span className="flex items-center gap-2">
              <Volume2 className="h-4 w-4 animate-pulse" aria-hidden="true" />
              Vic sta parlando...
            </span>
            <button
              type="button"
              onClick={stopSpeaking}
              className="min-h-[36px] rounded-xl bg-white px-2.5 text-[14px] font-bold text-[#14532D] border border-[#86EFAC] cursor-pointer"
            >
              Ferma
            </button>
          </div>
        ) : null}

        {voiceTranscriptPending ? (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-2xl border border-[#D8D4C9] bg-white px-3.5 py-2 text-[15px] font-semibold text-[#292524]"
          >
            <span>Controlla o modifica il testo prima di inviare.</span>
            <button
              type="button"
              onClick={() => {
                setInputText("");
                setInputSource("text");
                setVoiceTranscriptPending(false);
              }}
              aria-label="Cancella trascrizione"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F3F1EA] text-[#1A1A1A] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {voiceNotice ? (
          <p
            role="status"
            className="rounded-2xl border border-[#F5C573] bg-[#FFF4E0] px-3.5 py-2 text-[15px] font-semibold text-[#7C2D12]"
          >
            {voiceNotice}
          </p>
        ) : null}

        <form
          onSubmit={handleComposerSubmit}
          className="flex items-end gap-2 rounded-3xl border-2 border-[#D4CFC3] bg-white p-2 shadow-sm focus-within:border-[#1B5E4A]"
        >
          <label htmlFor="vic-composer-input" className="sr-only">
            Scrivi a Vic
          </label>
          <textarea
            ref={textareaRef}
            id="vic-composer-input"
            rows={1}
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              if (!voiceTranscriptPending) {
                setInputSource("text");
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (inputText.trim() && !loading && !creatingDraft) {
                  void handleSubmitUtterance(inputText, inputSource);
                }
              }
            }}
            placeholder="Scrivi a Vic..."
            className="min-h-[46px] max-h-28 flex-1 resize-none bg-transparent px-2.5 py-2 text-[18px] leading-snug text-[#0F172A] placeholder:text-[#78716C] focus:outline-none"
          />

          <button
            type="button"
            onClick={handleMicClick}
            aria-label={
              listening
                ? "Ferma dettatura vocale"
                : speechSupported
                  ? "Detta messaggio con la voce"
                  : "Dettatura vocale non supportata"
            }
            aria-pressed={listening}
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer ${
              listening
                ? "bg-[#B91C1C] text-white"
                : "bg-[#FFF3E3] text-[#C8470B] hover:bg-[#FFE3C2]"
            }`}
          >
            {listening ? (
              <MicOff className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Mic className="h-6 w-6" aria-hidden="true" />
            )}
          </button>

          <button
            type="submit"
            disabled={loading || creatingDraft || !inputText.trim()}
            aria-label="Invia messaggio"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1B5E4A] text-white transition-colors hover:bg-[#144939] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <Send className="h-5 w-5" aria-hidden="true" />
          </button>
        </form>
      </div>

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        title="Vuoi confermare questa proposta?"
        description={
          pendingConfirm?.proposal.proposalType === "existing_event"
            ? `Confermando ti iscriverai all'evento "${pendingConfirm.proposal.event.title}" presso ${pendingConfirm.proposal.event.venueName}.`
            : pendingConfirm?.proposal.proposalType === "neighbor_activity_draft"
              ? `Confermando creeremo l'evento "${pendingConfirm.proposal.activityDraft.title}" presso ${pendingConfirm.proposal.activityDraft.venueName} e invieremo gli inviti ai tuoi amici.`
              : ""
        }
        confirmLabel="Sì, conferma"
        cancelLabel="Torna indietro"
        busy={confirmBusy}
        onConfirm={() => void handleConfirmProposal()}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}
