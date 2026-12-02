"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Square,
  Volume2,
  X,
} from "lucide-react";
import type {
  HydratedProposalDTO,
  NoveltyPreference,
  ObjectiveType,
  OrganizationPlanDTO,
  PreferredDayGroup,
  SocialDiscoveryGoal,
} from "@/contracts";
import { VicMascot } from "@/components/ui/ViciniBrand";
import {
  ConfirmDialog,
  ErrorBanner,
} from "@/components/ui/Primitives";
import { ProposalCard } from "./ProposalCard";
import { viciniApi, ViciniApiError } from "@/lib/api-client";
import { routeVicMessage } from "@/lib/vic-intent";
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
  const [error, setError] = useState<string | null>(null);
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
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [inputText]);

  useEffect(() => {
    if (vicConversation.messages.length > 0) {
      threadEndRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [vicConversation.messages.length, loading]);

  const isEmpty = vicConversation.messages.length === 0;

  function stopSpeaking() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
  }

  function speakText(messageId: string, text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    // Pause microphone recognition while assistant speaks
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
  ) {
    setVicConversation((prev) => ({
      ...prev,
      messages: [...prev.messages, ...newMsgs],
    }));
    if (autoSpeakReply) {
      speakText(autoSpeakReply.id, autoSpeakReply.text);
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

    appendMessages([userMsg]);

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
    if (!trimmed || inFlightRef.current) return;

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
    const routed = routeVicMessage(trimmed, hasActivePlan);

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
          "Ciao! Come posso aiutarti oggi? Puoi chiedermi di trovare un evento, fare nuove conoscenze o organizzare qualcosa con i tuoi amici.";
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

    // `organize_request`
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

    // Pause assistant speech before starting microphone recognition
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
    if (!inputText.trim() || loading) return;
    void handleSubmitUtterance(inputText, inputSource);
  }

  async function handleConfirmProposal() {
    if (!pendingConfirm || confirmBusy) return;
    setConfirmBusy(true);
    setError(null);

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
            ? "La tua partecipazione era già confermata in Eventi."
            : "Partecipazione confermata! Trovi questo appuntamento nella sezione Eventi.";
        } else {
          outcomeText = `Ho creato l'evento "${res.data.createdEvent.event.title}" e inviato ${res.data.invitations.length} inviti ai tuoi amici.`;
        }
      } else {
        outcomeText =
          "Conferma registrata nella modalità preview locale (NEXT_PUBLIC_USE_MOCKS=true).";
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

  return (
    <div className="flex min-h-[calc(100dvh-15rem)] flex-col justify-between gap-4">
      {/* Minimal Header: Vic's name + small mascot + new conversation */}
      <div className="flex items-center justify-between gap-2 border-b border-[#E8E4DA] pb-3">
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

      {/* Body: Empty Conversation OR Chronological ChatGPT-style Thread */}
      {isEmpty ? (
        <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
          <div className="rounded-full bg-[#FFF3E3] p-3">
            <VicMascot size="lg" withBadge={false} />
          </div>

          <h2 className="mt-4 text-[26px] font-extrabold leading-snug text-[#0F172A]">
            Ciao! Come posso aiutarti oggi?
          </h2>

          <div
            aria-label="Idee per iniziare"
            className="mt-6 flex w-full max-w-md flex-col gap-3"
          >
            {EMPTY_STARTERS.map((starter) => (
              <button
                key={starter.promptText}
                type="button"
                disabled={loading}
                onClick={() =>
                  void handleSubmitUtterance(starter.promptText, "text")
                }
                className="min-h-[52px] w-full rounded-2xl border border-[#DFDBD0] bg-white px-4 py-3 text-left text-[18px] font-semibold text-[#0F172A] shadow-xs hover:border-[#1B5E4A] hover:bg-[#F2FBF5] cursor-pointer disabled:opacity-60"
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
          className="flex-1 space-y-5 py-2"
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

            return (
              <div key={msg.id} className="flex flex-col items-start space-y-3">
                {/* Left-aligned natural text — no decorated card around prose, no repeated large avatar */}
                <p className="text-[19px] leading-relaxed text-[#1A1A1A] break-words">
                  {msg.textIt}
                </p>

                {/* Discreet natural-language source disclosure when relevant */}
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

                {/* Validated Event Proposal Cards directly inside relevant assistant message */}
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
                lastSubmittedPrompt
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

      {/* Persistent Unified Bottom Message Composer */}
      <div className="sticky bottom-[74px] min-[360px]:bottom-[78px] z-30 space-y-2 bg-[#FAF9F6]/95 pt-2 pb-8 backdrop-blur">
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
                if (inputText.trim() && !loading) {
                  void handleSubmitUtterance(inputText, inputSource);
                }
              }
            }}
            placeholder="Scrivi a Vic..."
            className="min-h-[48px] max-h-32 flex-1 resize-none bg-transparent px-2.5 py-2.5 text-[18px] leading-snug text-[#0F172A] placeholder:text-[#78716C] focus:outline-none"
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
            disabled={loading || !inputText.trim()}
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
