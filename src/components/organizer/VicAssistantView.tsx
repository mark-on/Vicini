"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Keyboard,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import type {
  FallbackReasonCode,
  HydratedProposalDTO,
  ObjectiveType,
  OrganizationPlanDTO,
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
  SuccessBanner,
} from "@/components/ui/Primitives";
import { ProposalCard } from "./ProposalCard";
import { viciniApi, ViciniApiError } from "@/lib/api-client";
import { useApp } from "@/components/layout/AppContext";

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

const QUICK_PROMPTS: { label: string; objectiveType: ObjectiveType }[] = [
  {
    label: "Trova attività vicine a me",
    objectiveType: "discover_activities",
  },
  {
    label: "Organizza con i miei vicini",
    objectiveType: "organize_neighbors_activity",
  },
  {
    label: "Scopri persone affini",
    objectiveType: "discover_people",
  },
  {
    label: "Mantieni i contatti",
    objectiveType: "maintain_relationships",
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

function inferObjectiveFromText(text: string): ObjectiveType {
  const lower = text.toLowerCase();
  if (
    lower.includes("vicin") ||
    lower.includes("organizz") ||
    lower.includes("grupp") ||
    lower.includes("invit")
  ) {
    return "organize_neighbors_activity";
  }
  if (
    lower.includes("person") ||
    lower.includes("conosc") ||
    lower.includes("amic")
  ) {
    return "discover_people";
  }
  if (lower.includes("contatt") || lower.includes("sentir") || lower.includes("rived")) {
    return "maintain_relationships";
  }
  if (lower.includes("nuov") || lower.includes("hobby")) {
    return "meet_new_people_via_activity";
  }
  return "discover_activities";
}

export function VicAssistantView() {
  const { refreshCounts, showToast } = useApp();
  const [showTextBox, setShowTextBox] = useState(false);
  const [inputText, setInputText] = useState("");
  const [listening, setListening] = useState(false);
  const [speechSupported] = useState(() => {
    if (typeof window === "undefined") return false;
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  });
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(true);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [lastObjective, setLastObjective] = useState<ObjectiveType | null>(null);
  const [lastQueryText, setLastQueryText] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [confirmOutcomeText, setConfirmOutcomeText] = useState<string | null>(
    null,
  );
  const [plan, setPlan] = useState<OrganizationPlanDTO | null>(null);
  const [planIsDemo, setPlanIsDemo] = useState(false);
  const [confirmedIds, setConfirmedIds] = useState<Record<string, boolean>>({});
  const [pendingConfirm, setPendingConfirm] =
    useState<HydratedProposalDTO | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function speakItalian(text: string) {
    if (!voiceOutputEnabled || typeof window === "undefined") return;
    if (!("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "it-IT";
      utterance.rate = 0.94;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Non-critical speech output error
    }
  }

  async function requestPlan(objectiveType: ObjectiveType, spokenLabel: string) {
    setLoading(true);
    setError(null);
    setNeedsRefresh(false);
    setConfirmOutcomeText(null);
    setLastObjective(objectiveType);
    setLastQueryText(spokenLabel);
    try {
      const res = await viciniApi.organize({
        objective: {
          objectiveType,
          preferredDayGroup: "any",
          strictTimeConstraint: false,
          maxSelections: 3,
        },
      });
      setPlan(res.data);
      setPlanIsDemo(res.isDemoFallback);
      setConfirmedIds({});
      speakItalian(
        res.data.proposals.length > 0
          ? `${res.data.overallStrategyIt} Ho preparato ${res.data.proposals.length} proposte da confermare.`
          : res.data.overallStrategyIt,
      );
    } catch (err) {
      setError(
        err instanceof ViciniApiError
          ? err.message
          : "Vic non riesce a preparare una proposta in questo momento. Riprova.",
      );
    } finally {
      setLoading(false);
    }
  }

  function handleVoiceClick() {
    setVoiceNotice(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    if (typeof window === "undefined") return;
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!Ctor) {
      setVoiceNotice(
        "La dettatura vocale non è disponibile in questo browser. Puoi scrivere liberamente qui sotto oppure scegliere una proposta rapida.",
      );
      setShowTextBox(true);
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
          setInputText(transcript);
          const objective = inferObjectiveFromText(transcript);
          void requestPlan(objective, transcript);
        }
      };

      recognition.onerror = () => {
        setListening(false);
        setVoiceNotice(
          "Non sono riuscito ad ascoltare bene. Riprova a premere Parla oppure usa Scrivi.",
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
        "Microfono non disponibile al momento. Usa il pulsante Scrivi qui sotto.",
      );
      setShowTextBox(true);
    }
  }

  function handleTextSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;
    const objective = inferObjectiveFromText(trimmed);
    void requestPlan(objective, trimmed);
  }

  async function handleConfirmProposal() {
    if (!pendingConfirm || !plan) return;
    setConfirmBusy(true);
    setError(null);
    setNeedsRefresh(false);

    try {
      let summaryText = "Proposta confermata con successo!";
      if (!planIsDemo) {
        const res = await viciniApi.confirmProposal(pendingConfirm.proposalId, {
          stateFingerprint: plan.stateFingerprint,
        });
        if (res.data.action === "join_event") {
          summaryText = res.data.idempotentReplay
            ? "La tua partecipazione era già confermata in Eventi."
            : "Partecipazione confermata! Trovi questo appuntamento nella sezione Eventi.";
        } else if (res.data.action === "request_connection") {
          summaryText =
            "Richiesta di conoscenza inviata! Puoi seguirla dal tuo Profilo.";
        } else if (res.data.action === "create_and_invite_event") {
          summaryText = `Evento "${res.data.createdEvent.event.title}" creato e ${res.data.invitations.length} inviti inviati ai tuoi vicini (liberi di accettare).`;
        }
      } else {
        // Real Mode A execution when planner HTTP endpoint (T2.2) is not mounted yet
        if (pendingConfirm.proposalType === "existing_event") {
          await viciniApi.joinEvent(pendingConfirm.event.id);
          summaryText = `Ti sei iscritto a "${pendingConfirm.event.title}"! Trovi l'appuntamento in Eventi.`;
        } else if (pendingConfirm.proposalType === "discoverable_person") {
          await viciniApi.requestConnection(pendingConfirm.person.userId);
          summaryText = `Richiesta di conoscenza inviata a ${pendingConfirm.person.displayName}.`;
        } else if (pendingConfirm.proposalType === "neighbor_activity_draft") {
          const draft = pendingConfirm.activityDraft;
          await viciniApi.createEvent({
            title: draft.title,
            description: draft.description,
            categoryTag: draft.categoryTag,
            secondaryTags: [],
            venueId: draft.venueId,
            startsAt: draft.startsAt,
            endsAt: draft.endsAt,
            maxParticipants: draft.maxParticipants,
            accessibilityTags: draft.accessibilityTags,
            inviteConnectionIds: draft.suggestedParticipants.map((p) => p.userId),
          });
          summaryText = `Evento "${draft.title}" creato e inviti inviati ai vicini selezionati!`;
        }
      }

      setConfirmedIds((prev) => ({
        ...prev,
        [pendingConfirm.proposalId]: true,
      }));
      setConfirmOutcomeText(summaryText);
      showToast(summaryText, "success");
      speakItalian("Perfetto, la tua conferma è stata registrata.");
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
    <div className="space-y-6">
      {/* Main Hero — intentionally ultra-simple & calm */}
      <Card tone="white" className="flex flex-col items-center py-7 text-center">
        <div className="flex w-full justify-end">
          <button
            type="button"
            onClick={() => {
              const next = !voiceOutputEnabled;
              setVoiceOutputEnabled(next);
              if (
                !next &&
                typeof window !== "undefined" &&
                "speechSynthesis" in window
              ) {
                window.speechSynthesis.cancel();
              }
            }}
            aria-pressed={voiceOutputEnabled}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#DFDBD0] bg-[#FAF9F6] px-3.5 py-1.5 text-[15px] font-bold text-[#292524] hover:bg-[#EFECE4] cursor-pointer"
          >
            {voiceOutputEnabled ? (
              <>
                <Volume2 className="h-5 w-5 text-[#1B5E4A]" />
                Voce attiva
              </>
            ) : (
              <>
                <VolumeX className="h-5 w-5 text-[#57534E]" />
                Voce disattivata
              </>
            )}
          </button>
        </div>

        <div className="mt-1 rounded-full bg-[#FFF3E3] p-3">
          <VicMascot size="lg" withBadge={false} />
        </div>

        <h1 className="mt-4 text-[30px] font-extrabold tracking-tight text-[#0F172A]">
          Parla con Vic
        </h1>
        <p className="mt-2 max-w-md text-[19px] leading-relaxed text-[#44403C]">
          Chiedi, organizza, scopri nuove attività. Vic prepara solo proposte: sei sempre tu a decidere.
        </p>

        {/* Two prominent primary buttons: Parla and Scrivi */}
        <div className="mt-6 flex w-full max-w-sm flex-col gap-3.5">
          <Button
            variant="orange"
            size="lg"
            fullWidth
            onClick={handleVoiceClick}
            aria-pressed={listening}
            className="min-h-[64px] rounded-full text-[22px]"
          >
            {listening ? (
              <>
                <MicOff className="h-7 w-7" aria-hidden="true" />
                Sto ascoltando... Tocca per fermare
              </>
            ) : (
              <>
                <Mic className="h-7 w-7" aria-hidden="true" />
                Parla
              </>
            )}
          </Button>

          <Button
            variant="lavender"
            size="lg"
            fullWidth
            onClick={() => {
              setShowTextBox(true);
              window.setTimeout(() => textInputRef.current?.focus(), 60);
            }}
            className="min-h-[64px] rounded-full text-[22px]"
          >
            <Keyboard className="h-7 w-7" aria-hidden="true" />
            Scrivi
          </Button>
        </div>

        {!speechSupported ? (
          <p className="mt-3 text-[15px] text-[#57534E]">
            Puoi usare <strong>Scrivi</strong> o i suggerimenti rapidi qui sotto in qualsiasi momento.
          </p>
        ) : null}

        {voiceNotice ? (
          <p
            role="status"
            className="mt-4 rounded-2xl border border-[#F5C573] bg-[#FFF4E0] px-4 py-3 text-[16px] font-semibold text-[#7C2D12]"
          >
            {voiceNotice}
          </p>
        ) : null}
      </Card>

      {/* Text input box (always accessible on demand or after tapping Scrivi) */}
      {showTextBox ? (
        <Card tone="lavender">
          <form onSubmit={handleTextSubmit} className="space-y-3">
            <label
              htmlFor="vic-text-input"
              className="block text-[18px] font-extrabold text-[#2E1065]"
            >
              Scrivi a Vic cosa ti piacerebbe fare
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <input
                ref={textInputRef}
                id="vic-text-input"
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Es. Organizza un caffè con i miei vicini..."
                className="min-h-[54px] flex-1 rounded-2xl border-2 border-[#B9A7F5] bg-white px-4 text-[18px] text-[#0F172A]"
              />
              <Button type="submit" variant="primary" disabled={loading}>
                <Send className="h-5 w-5" aria-hidden="true" />
                Chiedi a Vic
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {/* One-tap simple requests */}
      <section aria-label="Richieste rapide per Vic">
        <h2 className="text-[20px] font-extrabold text-[#0F172A]">
          Oppure scegli un&apos;idea veloce
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {QUICK_PROMPTS.map((item) => (
            <button
              key={item.objectiveType}
              type="button"
              disabled={loading}
              onClick={() => void requestPlan(item.objectiveType, item.label)}
              className="flex min-h-[56px] items-center justify-between gap-2 rounded-2xl border-2 border-[#DFDBD0] bg-white px-4 py-3 text-left text-[18px] font-bold text-[#0F172A] hover:border-[#1B5E4A] hover:bg-[#F2FBF5] cursor-pointer disabled:opacity-60"
            >
              <span>{item.label}</span>
              <Sparkles className="h-5 w-5 shrink-0 text-[#C8470B]" aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      {error ? (
        <div className="space-y-3">
          <ErrorBanner
            message={error}
            onRetry={
              lastObjective && lastQueryText
                ? () => void requestPlan(lastObjective, lastQueryText)
                : undefined
            }
          />
          {needsRefresh && lastObjective && lastQueryText ? (
            <Button
              variant="primary"
              fullWidth
              onClick={() => void requestPlan(lastObjective, lastQueryText)}
            >
              <RefreshCw className="h-5 w-5" aria-hidden="true" />
              Chiedi proposte aggiornate
            </Button>
          ) : null}
        </div>
      ) : null}

      {confirmOutcomeText ? (
        <div className="space-y-3">
          <SuccessBanner message={confirmOutcomeText} />
          <div className="flex flex-wrap gap-3">
            <Link
              href="/eventi"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1B5E4A] bg-white px-4 py-2 text-[17px] font-bold text-[#14532D] hover:bg-[#E6F6EC]"
            >
              <Calendar className="h-5 w-5" aria-hidden="true" />
              Vai ai tuoi Eventi
            </Link>
          </div>
        </div>
      ) : null}

      {loading ? <LoadingCard label="Vic sta preparando le proposte per te..." /> : null}

      {/* Validated Organization Plan & Proposal Cards */}
      {plan && !loading ? (
        <section aria-label="Proposte preparate da Vic" className="space-y-4">
          <Card tone="peach" className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {plan.decisionSource === "llm_organizer" ? (
                  <Badge tone="sage">Decisione Vicini AI</Badge>
                ) : plan.decisionSource === "deterministic_fallback" ? (
                  <Badge tone="sky">Modalità guidata locale</Badge>
                ) : (
                  <Badge tone="neutral">Nessuna opzione compatibile</Badge>
                )}

                {plan.adaptedFromDailyQuestion ? (
                  <Badge tone="lavender">Adattato alla Domanda del giorno</Badge>
                ) : null}
              </div>

              {planIsDemo ? (
                <DemoLabel text="Planner demo (in attesa di T2.2)" />
              ) : null}
            </div>

            {lastQueryText ? (
              <p className="text-[16px] font-semibold text-[#7C2D12]">
                Richiesta: &ldquo;{lastQueryText}&rdquo;
              </p>
            ) : null}

            <p className="text-[18px] font-bold leading-relaxed text-[#0F172A]">
              {plan.overallStrategyIt}
            </p>

            {plan.decisionSource === "deterministic_fallback" &&
            plan.fallbackReasonCode ? (
              <p className="rounded-xl bg-white/80 px-3.5 py-2 text-[15px] font-medium text-[#292524]">
                {FALLBACK_EXPLANATION_IT[plan.fallbackReasonCode]}
              </p>
            ) : null}
          </Card>

          {plan.proposals.length === 0 ? (
            <Card tone="white">
              <p className="text-[18px] text-[#292524]">
                Al momento non ci sono proposte disponibili per questa richiesta. Puoi esplorare la mappa in Scopri o creare un evento in Eventi.
              </p>
            </Card>
          ) : (
            <div className="space-y-4">
              {plan.proposals.map((proposal) => (
                <ProposalCard
                  key={proposal.proposalId}
                  proposal={proposal}
                  confirmed={Boolean(confirmedIds[proposal.proposalId])}
                  busy={confirmBusy}
                  onRequestConfirm={(p) => setPendingConfirm(p)}
                />
              ))}
            </div>
          )}
        </section>
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        title="Vuoi confermare questa proposta?"
        description={
          pendingConfirm?.proposalType === "existing_event"
            ? `Confermando ti iscriverai all'evento "${pendingConfirm.event.title}" presso ${pendingConfirm.event.venueName}.`
            : pendingConfirm?.proposalType === "discoverable_person"
              ? `Confermando invieremo una richiesta di conoscenza a ${pendingConfirm.person.displayName}. Potrà accettarla liberamente.`
              : pendingConfirm?.proposalType === "neighbor_activity_draft"
                ? `Confermando creeremo l'evento "${pendingConfirm.activityDraft.title}" presso ${pendingConfirm.activityDraft.venueName} e invieremo gli inviti ai vicini indicati.`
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
