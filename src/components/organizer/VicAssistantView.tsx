"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Compass,
  Keyboard,
  Mic,
  MicOff,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  User,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type {
  FallbackReasonCode,
  HydratedProposalDTO,
  NoveltyPreference,
  OrganizationPlanDTO,
  PreferredDayGroup,
} from "@/contracts";
import { VicMascot } from "@/components/ui/ViciniBrand";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DemoLabel,
  ErrorBanner,
  LoadingCard,
} from "@/components/ui/Primitives";
import { ProposalCard } from "./ProposalCard";
import { viciniApi, ViciniApiError } from "@/lib/api-client";
import {
  routeVicMessage,
  type VicSupportedObjectiveType,
} from "@/lib/vic-intent";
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

const QUICK_IDEAS: { label: string; promptText: string }[] = [
  {
    label: "Trova attività vicine a me",
    promptText: "Trova attività vicine a me",
  },
  {
    label: "Fai nuove conoscenze",
    promptText: "Fai nuove conoscenze",
  },
  {
    label: "Organizza con i miei vicini",
    promptText: "Organizza con i miei vicini",
  },
  {
    label: "Mantieni i contatti",
    promptText: "Mantieni i contatti",
  },
];

const FOLLOWUP_CHIPS: { label: string; promptText: string }[] = [
  {
    label: "Mostrami un'altra attività",
    promptText: "Mostrami un'altra attività",
  },
  {
    label: "Qualcosa di più tranquillo",
    promptText: "Vorrei qualcosa di più tranquillo",
  },
  {
    label: "Nel fine settimana",
    promptText: "Nel fine settimana",
  },
  {
    label: "Ripeti",
    promptText: "Ripeti quello che hai detto",
  },
];

const FALLBACK_EXPLANATION_IT: Record<FallbackReasonCode, string> = {
  PROVIDER_UNCONFIGURED:
    "Modalità guidata locale attiva: le proposte sono selezionate in modo trasparente dal motore locale di Vicini.",
  PROVIDER_TIMEOUT:
    "Il servizio AI ha impiegato troppo tempo: abbiamo preparato subito proposte sicure in modalità guidata locale.",
  PROVIDER_ERROR:
    "Servizio AI temporaneamente non disponibile: abbiamo usato la modalità guidata locale.",
  VALIDATION_REJECTED:
    "Per la tua sicurezza abbiamo applicato la modalità guidata locale verificata.",
};

function buildAssistantPlanText(plan: OrganizationPlanDTO): string {
  const proposalCount = plan.proposals.filter(
    (p) => p.proposalType !== "discoverable_person",
  ).length;
  if (proposalCount === 0) {
    return `${plan.overallStrategyIt} Non ci sono proposte compatibili al momento: puoi esplorare Scopri o creare un evento in Eventi.`;
  }
  return `${plan.overallStrategyIt} Ho preparato ${proposalCount === 1 ? "una proposta" : `${proposalCount} proposte`} qui sotto: puoi leggerle con calma e confermare solo se desideri.`;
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

let vicSeq = 0;
function nextMessageId(prefix: string): string {
  vicSeq += 1;
  return `${prefix}_${Date.now()}_${vicSeq}`;
}

function getCurrentTimeMs(): number {
  return Date.now();
}

export function VicAssistantView() {
  const {
    vicConversation,
    setVicConversation,
    resetVicConversation,
    refreshCounts,
    showToast,
  } = useApp();

  const [inputText, setInputText] = useState("");
  const [inputSource, setInputSource] = useState<"voice" | "text">("text");
  const [voiceDraftReady, setVoiceDraftReady] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(
    null,
  );
  const [speechSupported, setSpeechSupported] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [lastSubmittedPrompt, setLastSubmittedPrompt] = useState<
    { text: string; source: "voice" | "text" } | null
  >(null);
  const [pendingConfirm, setPendingConfirm] = useState<{
    proposal: HydratedProposalDTO;
    stateFingerprint: string;
    isDemo: boolean;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const inFlightRef = useRef(false);
  const lastSubmissionRef = useRef<{ text: string; at: number } | null>(null);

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

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [vicConversation.messages.length, loading]);

  const hasAnyPlan = useMemo(
    () => vicConversation.messages.some((m) => Boolean(m.plan)),
    [vicConversation.messages],
  );

  function stopSpeaking() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
  }

  function speakMessage(
    messageId: string,
    text: string,
    forcePlay = false,
  ) {
    if (!forcePlay && !vicConversation.voiceOutputEnabled) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    // Pause microphone recognition while Vic speaks so Vic never listens to itself
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "it-IT";
      utterance.rate = 0.94;
      utterance.onstart = () => setSpeakingMessageId(messageId);
      utterance.onend = () => setSpeakingMessageId(null);
      utterance.onerror = () => setSpeakingMessageId(null);
      setSpeakingMessageId(messageId);
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeakingMessageId(null);
    }
  }

  function appendMessages(newMsgs: VicChatMessage[]) {
    setVicConversation((prev) => ({
      ...prev,
      messages: [...prev.messages, ...newMsgs],
    }));
  }

  async function executePlannerTurn(
    userMsg: VicChatMessage | null,
    params: {
      objectiveType: VicSupportedObjectiveType;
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
    setNeedsRefresh(false);

    if (userMsg) {
      appendMessages([userMsg]);
    }

    try {
      const res = await viciniApi.organize({
        objective: {
          objectiveType: params.objectiveType,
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

      const assistantText = buildAssistantPlanText(res.data);
      const assistantId = nextMessageId("vic_asst");
      const newShownIds = collectShownEventIds(res.data);

      setVicConversation((prev) => ({
        ...prev,
        activeObjective: params.objectiveType,
        activeNovelty: params.noveltyOverride,
        activePreferredDayGroup: params.preferredDayGroup ?? "any",
        activeStrictTimeConstraint: params.strictTimeConstraint ?? false,
        excludedEventIds: Array.from(
          new Set([...(params.excludeIds ?? prev.excludedEventIds), ...newShownIds]),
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

      speakMessage(assistantId, assistantText);
    } catch (err) {
      if (
        err instanceof ViciniApiError &&
        (err.code === "PROPOSAL_EXPIRED" || err.code === "PROPOSAL_STALE")
      ) {
        setNeedsRefresh(true);
      }
      const msg =
        err instanceof ViciniApiError
          ? err.message
          : "Vic non riesce a preparare una proposta in questo momento. Riprova.";
      setError(msg);
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }

  async function handleUserUtterance(
    rawText: string,
    source: "voice" | "text",
  ) {
    const trimmed = rawText.trim();
    if (!trimmed || inFlightRef.current) return;

    // Prevent accidental duplicate rapid double-tap of the exact same utterance
    const now = getCurrentTimeMs();
    if (
      lastSubmissionRef.current &&
      lastSubmissionRef.current.text === trimmed &&
      now - lastSubmissionRef.current.at < 800
    ) {
      return;
    }
    lastSubmissionRef.current = { text: trimmed, at: now };

    setLastSubmittedPrompt({ text: trimmed, source });
    setInputText("");
    setInputSource("text");
    setVoiceDraftReady(false);
    setVoiceNotice(null);
    setError(null);
    setNeedsRefresh(false);

    const userMessage: VicChatMessage = {
      id: nextMessageId("vic_usr"),
      role: "user",
      inputSource: source,
      textIt: trimmed,
    };

    const routed = routeVicMessage(trimmed, hasAnyPlan);

    if (routed.kind === "repeat_last") {
      const lastAssistant = [...vicConversation.messages]
        .reverse()
        .find((m) => m.role === "assistant");
      const textToRepeat = lastAssistant
        ? lastAssistant.textIt
        : "Ciao! Sono Vic: dimmi pure se vuoi cercare un evento vicino a te, fare nuove conoscenze o organizzare qualcosa con i tuoi vicini.";
      const replyId = nextMessageId("vic_asst");
      appendMessages([
        userMessage,
        {
          id: replyId,
          role: "assistant",
          textIt: textToRepeat,
        },
      ]);
      speakMessage(replyId, textToRepeat, true);
      return;
    }

    if (routed.kind === "out_of_domain") {
      const replyId = nextMessageId("vic_asst");
      appendMessages([
        userMessage,
        {
          id: replyId,
          role: "assistant",
          textIt: routed.replyIt,
          quickReplies: QUICK_IDEAS.slice(0, 3),
        },
      ]);
      speakMessage(replyId, routed.replyIt);
      return;
    }

    if (routed.kind === "app_help") {
      const replyId = nextMessageId("vic_asst");
      appendMessages([
        userMessage,
        {
          id: replyId,
          role: "assistant",
          textIt: routed.replyIt,
          showScopriLink: true,
          showEventsLink: true,
          showProfiloLink: true,
        },
      ]);
      speakMessage(replyId, routed.replyIt);
      return;
    }

    if (routed.kind === "unsupported_refinement") {
      const replyId = nextMessageId("vic_asst");
      appendMessages([
        userMessage,
        {
          id: replyId,
          role: "assistant",
          textIt: routed.replyIt,
          showProfiloLink: routed.reasonCode === "time_of_day",
          showScopriLink: true,
          quickReplies: [
            { label: "Nel fine settimana", promptText: "Nel fine settimana" },
            { label: "Nei giorni feriali", promptText: "Nei giorni feriali" },
            {
              label: "Mostrami un'altra attività",
              promptText: "Mostrami un'altra attività",
            },
          ],
        },
      ]);
      speakMessage(replyId, routed.replyIt);
      return;
    }

    if (routed.kind === "clarification_needed") {
      const replyId = nextMessageId("vic_asst");
      appendMessages([
        userMessage,
        {
          id: replyId,
          role: "assistant",
          textIt: routed.replyIt,
          quickReplies: QUICK_IDEAS.slice(0, 3),
        },
      ]);
      speakMessage(replyId, routed.replyIt);
      return;
    }

    if (routed.kind === "followup_refinement") {
      if (routed.refinement === "another_activity" && !vicConversation.activeObjective) {
        // Explicit "Mostrami un'altra attività" without prior turn starts activity discovery
        await executePlannerTurn(userMessage, {
          objectiveType: "discover_activities",
          preferredDayGroup: "any",
          strictTimeConstraint: false,
          excludeIds: [],
        });
        return;
      }

      const targetObjective =
        vicConversation.activeObjective ?? "discover_activities";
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
      }

      await executePlannerTurn(userMessage, {
        objectiveType: targetObjective,
        noveltyOverride: nextNovelty,
        preferredDayGroup: nextDayGroup,
        strictTimeConstraint: nextStrictTime,
        excludeIds: nextExcludes,
      });
      return;
    }

    // Direct planner objective
    await executePlannerTurn(userMessage, {
      objectiveType: routed.objectiveType,
      noveltyOverride: routed.noveltyOverride,
      preferredDayGroup: routed.preferredDayGroup ?? "any",
      strictTimeConstraint: routed.strictTimeConstraint ?? false,
      excludeIds: [],
    });
  }

  function handleVoiceClick() {
    setVoiceNotice(null);

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    // Stop Vic's voice before opening microphone recognition
    stopSpeaking();

    if (typeof window === "undefined") return;
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!Ctor) {
      setVoiceNotice(
        "La dettatura vocale non è disponibile in questo browser. Puoi scrivere qui sotto o toccare una proposta rapida.",
      );
      window.setTimeout(() => textInputRef.current?.focus(), 60);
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
          // Place transcription in editable input so user can inspect or correct before sending
          setInputText(transcript);
          setInputSource("voice");
          setVoiceDraftReady(true);
          window.setTimeout(() => textInputRef.current?.focus(), 40);
        }
      };

      recognition.onerror = () => {
        setListening(false);
        setVoiceNotice(
          "Non sono riuscito ad ascoltare bene. Riprova a premere Parla oppure scrivi qui sotto.",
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
        "Microfono non disponibile al momento. Usa il campo di testo qui sotto.",
      );
      window.setTimeout(() => textInputRef.current?.focus(), 60);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!inputText.trim() || loading) return;
    void handleUserUtterance(inputText, inputSource);
  }

  async function handleConfirmProposal() {
    if (!pendingConfirm || confirmBusy) return;
    setConfirmBusy(true);
    setError(null);
    setNeedsRefresh(false);

    try {
      let outcomeText = "Proposta confermata con successo!";
      if (!pendingConfirm.isDemo) {
        const res = await viciniApi.confirmProposal(
          pendingConfirm.proposal.proposalId,
          {
            stateFingerprint: pendingConfirm.stateFingerprint,
          },
        );
        if (res.data.action === "join_event") {
          outcomeText = res.data.idempotentReplay
            ? "La tua partecipazione era già confermata nella sezione Eventi."
            : "Partecipazione confermata! Ho aggiunto questo appuntamento nella tua sezione Eventi.";
        } else if (res.data.action === "request_connection") {
          outcomeText =
            "Richiesta di conoscenza inviata! Puoi controllarla nel tuo Profilo.";
        } else if (res.data.action === "create_and_invite_event") {
          outcomeText = `Ho creato l'evento "${res.data.createdEvent.event.title}" e inviato ${res.data.invitations.length} inviti ai tuoi vicini (ogni persona deciderà liberamente).`;
        }
      } else {
        outcomeText =
          "Conferma registrata nella modalità preview locale (NEXT_PUBLIC_USE_MOCKS=true).";
      }

      const outcomeId = nextMessageId("vic_confirm");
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
      speakMessage(outcomeId, outcomeText);
      await refreshCounts();
    } catch (err) {
      if (
        err instanceof ViciniApiError &&
        (err.code === "PROPOSAL_EXPIRED" || err.code === "PROPOSAL_STALE")
      ) {
        setNeedsRefresh(true);
      }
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

  return (
    <div className="space-y-4">
      {/* Compact Friendly Header */}
      <Card tone="white" className="space-y-3 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <div className="shrink-0 rounded-full bg-[#FFF3E3] p-1.5">
              <VicMascot size="sm" withBadge={false} />
            </div>
            <div className="min-w-0">
              <h1 className="text-[24px] font-extrabold leading-tight text-[#0F172A]">
                Parla con Vic
              </h1>
              <p className="text-[15px] text-[#44403C]">
                Chiedi a voce o scrivi: prepariamo tutto insieme.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !vicConversation.voiceOutputEnabled;
                if (!next) stopSpeaking();
                setVicConversation((prev) => ({
                  ...prev,
                  voiceOutputEnabled: next,
                }));
              }}
              aria-pressed={vicConversation.voiceOutputEnabled}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#DFDBD0] bg-[#FAF9F6] px-3 py-1.5 text-[14px] font-bold text-[#292524] hover:bg-[#EFECE4] cursor-pointer"
            >
              {vicConversation.voiceOutputEnabled ? (
                <>
                  <Volume2 className="h-4 w-4 text-[#1B5E4A]" />
                  Voce attiva
                </>
              ) : (
                <>
                  <VolumeX className="h-4 w-4 text-[#57534E]" />
                  Voce spenta
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                resetVicConversation();
                setError(null);
                setNeedsRefresh(false);
              }}
              aria-label="Inizia una nuova conversazione"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#DFDBD0] bg-white px-3 py-1.5 text-[14px] font-bold text-[#1B5E4A] hover:bg-[#E6F6EC] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Nuova
            </button>
          </div>
        </div>

        {/* Speaking / Listening live indicators */}
        {listening ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between gap-2 rounded-2xl border border-[#FDBA74] bg-[#FFF7ED] px-4 py-2.5 text-[16px] font-bold text-[#9A3412]"
          >
            <span className="flex items-center gap-2">
              <Mic className="h-5 w-5 animate-pulse" aria-hidden="true" />
              Sto ascoltando... parla pure con calma
            </span>
            <button
              type="button"
              onClick={handleVoiceClick}
              className="rounded-xl bg-white px-3 py-1 text-[14px] font-extrabold text-[#9A3412] border border-[#FDBA74] cursor-pointer"
            >
              Ferma
            </button>
          </div>
        ) : null}

        {speakingMessageId ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between gap-2 rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] px-4 py-2.5 text-[16px] font-bold text-[#14532D]"
          >
            <span className="flex items-center gap-2">
              <Volume2 className="h-5 w-5 animate-pulse" aria-hidden="true" />
              Vic sta parlando (microfono in pausa)...
            </span>
            <button
              type="button"
              onClick={stopSpeaking}
              className="inline-flex items-center gap-1 rounded-xl border border-[#86EFAC] bg-white px-3 py-1 text-[14px] font-extrabold text-[#14532D] cursor-pointer"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              Ferma voce
            </button>
          </div>
        ) : null}
      </Card>

      {/* Chronological Conversation Thread */}
      <section
        aria-label="Conversazione con Vic"
        role="log"
        aria-live="polite"
        className="space-y-4"
      >
        {vicConversation.messages.map((msg) => {
          if (msg.role === "user") {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[88%] rounded-3xl rounded-br-md border border-[#A7E3BC] bg-[#E6F6EC] px-4 py-3.5 text-[#14532D] shadow-sm">
                  <div className="mb-1 flex items-center justify-end gap-1.5 text-[13px] font-bold text-[#1B5E4A]">
                    {msg.inputSource === "voice" ? (
                      <>
                        <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Voce trascritta</span>
                      </>
                    ) : (
                      <>
                        <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Messaggio scritto</span>
                      </>
                    )}
                  </div>
                  <p className="text-[18px] font-bold leading-snug break-words">
                    {msg.textIt}
                  </p>
                </div>
              </div>
            );
          }

          const isSpeakingThis = speakingMessageId === msg.id;
          const visibleProposals =
            msg.plan?.proposals.filter(
              (p) => p.proposalType !== "discoverable_person",
            ) ?? [];

          return (
            <div key={msg.id} className="flex justify-start">
              <div className="w-full space-y-3 rounded-3xl rounded-bl-md border border-[#DFDBD0] bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[15px] font-extrabold text-[#C8470B]">
                      <VicMascot size="sm" withBadge={false} className="!h-7 !w-7" />
                      Vic
                    </span>

                    {msg.plan ? (
                      msg.plan.decisionSource === "llm_organizer" ? (
                        <Badge tone="sage">Decisione Vicini AI</Badge>
                      ) : msg.plan.decisionSource === "deterministic_fallback" ? (
                        <Badge tone="sky">Modalità guidata locale</Badge>
                      ) : (
                        <Badge tone="neutral">Nessuna opzione compatibile</Badge>
                      )
                    ) : null}

                    {msg.plan?.adaptedFromDailyQuestion ? (
                      <Badge tone="lavender">Adattato alla Domanda del giorno</Badge>
                    ) : null}

                    {msg.planIsDemo ? (
                      <DemoLabel text="Preview mock locale" />
                    ) : null}
                  </div>

                  {/* Replay control on every assistant bubble */}
                  <button
                    type="button"
                    onClick={() => {
                      if (isSpeakingThis) {
                        stopSpeaking();
                      } else {
                        speakMessage(msg.id, msg.textIt, true);
                      }
                    }}
                    aria-label={
                      isSpeakingThis
                        ? "Ferma riproduzione risposta"
                        : "Ascolta di nuovo questa risposta"
                    }
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#DFDBD0] bg-[#FAF9F6] px-3 py-1 text-[14px] font-bold text-[#0F172A] hover:bg-[#EFECE4] cursor-pointer"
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
                </div>

                {/* Exact assistant text that is pronounced */}
                <p className="text-[18px] leading-relaxed text-[#1A1A1A] break-words">
                  {msg.textIt}
                </p>

                {msg.plan?.decisionSource === "deterministic_fallback" &&
                msg.plan.fallbackReasonCode ? (
                  <p className="rounded-2xl bg-[#FAF9F6] px-3.5 py-2 text-[15px] font-medium text-[#44403C]">
                    {FALLBACK_EXPLANATION_IT[msg.plan.fallbackReasonCode]}
                  </p>
                ) : null}

                {/* Validated Event / Neighbor Activity Proposal Cards inside assistant turn */}
                {visibleProposals.length > 0 && msg.plan ? (
                  <div className="space-y-3 pt-1">
                    {visibleProposals.map((proposal) => (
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

                {/* Quick clarification / follow-up buttons */}
                {msg.quickReplies && msg.quickReplies.length > 0 ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {msg.quickReplies.map((qr) => (
                      <button
                        key={qr.promptText}
                        type="button"
                        disabled={loading}
                        onClick={() =>
                          void handleUserUtterance(qr.promptText, "text")
                        }
                        className="inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl border-2 border-[#C4B5FD] bg-[#EFEAFE] px-4 py-2 text-[16px] font-bold text-[#2E1065] hover:bg-[#E2D8FC] cursor-pointer disabled:opacity-60"
                      >
                        <Sparkles className="h-4 w-4 shrink-0" />
                        {qr.label}
                      </button>
                    ))}
                  </div>
                ) : null}

                {/* Navigation links when relevant */}
                {msg.showEventsLink || msg.showScopriLink || msg.showProfiloLink ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {msg.showEventsLink ? (
                      <Link
                        href="/eventi"
                        className="inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl border border-[#1B5E4A] bg-[#E6F6EC] px-3.5 py-2 text-[16px] font-bold text-[#14532D] hover:bg-[#D5EEDF]"
                      >
                        <Calendar className="h-4 w-4" aria-hidden="true" />
                        Eventi
                      </Link>
                    ) : null}
                    {msg.showScopriLink ? (
                      <Link
                        href="/scopri"
                        className="inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl border border-[#CFCBC0] bg-[#FAF9F6] px-3.5 py-2 text-[16px] font-bold text-[#0F172A] hover:bg-[#EFECE4]"
                      >
                        <Compass className="h-4 w-4" aria-hidden="true" />
                        Scopri
                      </Link>
                    ) : null}
                    {msg.showProfiloLink ? (
                      <Link
                        href="/profilo"
                        className="inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl border border-[#CFCBC0] bg-[#FAF9F6] px-3.5 py-2 text-[16px] font-bold text-[#0F172A] hover:bg-[#EFECE4]"
                      >
                        <User className="h-4 w-4" aria-hidden="true" />
                        Profilo
                      </Link>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}

        {loading ? (
          <LoadingCard label="Vic sta cercando le proposte per te..." />
        ) : null}

        {error ? (
          <div className="space-y-2.5">
            <ErrorBanner
              message={error}
              onRetry={
                lastSubmittedPrompt
                  ? () =>
                      void handleUserUtterance(
                        lastSubmittedPrompt.text,
                        lastSubmittedPrompt.source,
                      )
                  : undefined
              }
            />
            {needsRefresh && lastSubmittedPrompt ? (
              <Button
                variant="primary"
                fullWidth
                onClick={() =>
                  void handleUserUtterance(
                    lastSubmittedPrompt.text,
                    lastSubmittedPrompt.source,
                  )
                }
              >
                <RefreshCw className="h-5 w-5" aria-hidden="true" />
                Chiedi proposte aggiornate
              </Button>
            ) : null}
          </div>
        ) : null}

        <div ref={threadEndRef} />
      </section>

      {/* Quick Prompts & Supported Follow-Up Chips */}
      <section aria-label="Azioni rapide per Vic" className="space-y-2.5">
        <h2 className="text-[18px] font-extrabold text-[#0F172A]">
          {hasAnyPlan ? "Oppure continua così:" : "Cosa posso chiederti?"}
        </h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(hasAnyPlan ? FOLLOWUP_CHIPS : QUICK_IDEAS).map((item) => (
            <button
              key={item.promptText}
              type="button"
              disabled={loading}
              onClick={() => void handleUserUtterance(item.promptText, "text")}
              className="flex min-h-[52px] items-center justify-between gap-2 rounded-2xl border-2 border-[#DFDBD0] bg-white px-4 py-2.5 text-left text-[17px] font-bold text-[#0F172A] hover:border-[#1B5E4A] hover:bg-[#F2FBF5] cursor-pointer disabled:opacity-60"
            >
              <span>{item.label}</span>
              <Sparkles
                className="h-5 w-5 shrink-0 text-[#C8470B]"
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </section>

      {/* Unified Voice + Text Composer */}
      <Card tone="lavender" className="space-y-3">
        {voiceDraftReady ? (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-2xl border border-[#FDBA74] bg-[#FFF7ED] px-3.5 py-2 text-[15px] font-bold text-[#9A3412]"
          >
            <span>
              Trascrizione vocale pronta: controlla o modifica il testo prima di inviare.
            </span>
            <button
              type="button"
              onClick={() => {
                setInputText("");
                setInputSource("text");
                setVoiceDraftReady(false);
              }}
              aria-label="Cancella trascrizione vocale"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#9A3412] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {voiceNotice ? (
          <p
            role="status"
            className="rounded-2xl border border-[#F5C573] bg-[#FFF4E0] px-3.5 py-2.5 text-[15px] font-semibold text-[#7C2D12]"
          >
            {voiceNotice}
          </p>
        ) : null}

        <form onSubmit={handleFormSubmit} className="space-y-3">
          <div>
            <label
              htmlFor="vic-chat-input"
              className="block text-[17px] font-extrabold text-[#2E1065]"
            >
              Scrivi o detta il tuo messaggio
            </label>
            <input
              ref={textInputRef}
              id="vic-chat-input"
              type="text"
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                if (!voiceDraftReady) {
                  setInputSource("text");
                }
              }}
              placeholder="Es. Trova attività vicine a me..."
              className="mt-1.5 min-h-[54px] w-full rounded-2xl border-2 border-[#B9A7F5] bg-white px-4 text-[18px] text-[#0F172A]"
            />
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Button
              type="button"
              variant="orange"
              size="lg"
              fullWidth
              onClick={handleVoiceClick}
              aria-pressed={listening}
              className="rounded-full"
            >
              {listening ? (
                <>
                  <MicOff className="h-6 w-6" aria-hidden="true" />
                  Ferma ascolto
                </>
              ) : (
                <>
                  <Mic className="h-6 w-6" aria-hidden="true" />
                  Parla
                </>
              )}
            </Button>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={loading || !inputText.trim()}
              className="rounded-full"
            >
              <Send className="h-5 w-5" aria-hidden="true" />
              Invia
            </Button>
          </div>

          {!speechSupported ? (
            <p className="text-[14px] text-[#3B0764]">
              Se la dettatura vocale non è supportata dal browser, puoi sempre scrivere qui sopra o scegliere un&apos;azione rapida.
            </p>
          ) : null}
        </form>
      </Card>

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        title="Vuoi confermare questa proposta?"
        description={
          pendingConfirm?.proposal.proposalType === "existing_event"
            ? `Confermando ti iscriverai all'evento "${pendingConfirm.proposal.event.title}" presso ${pendingConfirm.proposal.event.venueName}.`
            : pendingConfirm?.proposal.proposalType === "neighbor_activity_draft"
              ? `Confermando creeremo l'evento "${pendingConfirm.proposal.activityDraft.title}" presso ${pendingConfirm.proposal.activityDraft.venueName} e invieremo gli inviti ai vicini indicati.`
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
