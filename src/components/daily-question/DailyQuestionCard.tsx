"use client";

import React, { useState } from "react";
import { Check, RefreshCw, Sun } from "lucide-react";
import type {
  DailyQuestionOptionDTO,
  DailyQuestionTodayResponse,
} from "@/contracts";
import { Card, Button, Badge, ErrorBanner } from "@/components/ui/Primitives";
import { DailyQuestionIllustration } from "@/components/ui/CategoryIcon";
import { CATEGORY_THEMES, getInterestLabel } from "@/lib/format";
import { viciniApi, ViciniApiError } from "@/lib/api-client";

interface DailyQuestionCardProps {
  data: DailyQuestionTodayResponse;
  onUpdated: () => void | Promise<void>;
}

const CARD_BG_FALLBACKS = [
  "bg-[#E6F6EC] border-[#A7E3BC] text-[#14532D]",
  "bg-[#FFF3DC] border-[#F6CC82] text-[#7C2D12]",
  "bg-[#EFEAFE] border-[#C9B7FA] text-[#3B0764]",
  "bg-[#FEECEB] border-[#F8BABA] text-[#7F1D1D]",
];

export function DailyQuestionCard({ data, onUpdated }: DailyQuestionCardProps) {
  const [submitting, setSubmitting] = useState(false);
  const [revising, setRevising] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [affectedMessage, setAffectedMessage] = useState<string | null>(null);

  const question = data.question;
  const isAnswered = data.status === "answered" && !revising;
  const isSkipped = data.status === "skipped" && !revising;

  async function handleSelectOption(option: DailyQuestionOptionDTO) {
    if (!question || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await viciniApi.answerDailyQuestion({
        questionId: question.id,
        scheduledDate: data.scheduledDate,
        status: "answered",
        selectedOptionId: option.optionId,
        allowRevision: data.status !== "pending",
      });
      const tagsLabel = res.data.affectedInterests
        .map((t) => getInterestLabel(t))
        .join(", ");
      setAffectedMessage(
        tagsLabel
          ? `Risposta salvata! Terremo più in vista: ${tagsLabel}.`
          : "Risposta salvata con successo!",
      );
      setRevising(false);
      await onUpdated();
    } catch (err) {
      setError(
        err instanceof ViciniApiError
          ? err.message
          : "Non siamo riusciti a salvare la risposta. Riprova.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSkip() {
    if (!question || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await viciniApi.answerDailyQuestion({
        questionId: question.id,
        scheduledDate: data.scheduledDate,
        status: "skipped",
        selectedOptionId: null,
        allowRevision: data.status !== "pending",
      });
      setAffectedMessage("Va benissimo, nessuna pressione! Ci risentiamo domani.");
      setRevising(false);
      await onUpdated();
    } catch (err) {
      setError(
        err instanceof ViciniApiError
          ? err.message
          : "Impossibile saltare la domanda in questo momento.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (data.status === "exhausted" || !question) {
    return (
      <Card tone="peach">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE4B5] px-3.5 py-1 text-[16px] font-extrabold text-[#7C2D12]">
            <Sun className="h-5 w-5" aria-hidden="true" />
            Domanda del giorno
          </span>
        </div>
        <p className="mt-3 text-[19px] font-bold text-[#0F172A]">
          Hai completato tutte le domande di oggi.
        </p>
        <p className="mt-1 text-[17px] text-[#44403C]">
          Puoi sempre esplorare le attività o parlare con Vic quando vuoi.
        </p>
      </Card>
    );
  }

  const selectedOption = question.options.find(
    (o) => o.optionId === data.selectedOptionId,
  );

  return (
    <Card tone="peach" className="relative">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE4B5] px-3.5 py-1 text-[16px] font-extrabold text-[#7C2D12]">
          <Sun className="h-5 w-5 text-[#D97706]" aria-hidden="true" />
          Domanda del giorno
        </span>
        {data.status !== "pending" && !revising ? (
          <Badge tone="sage">
            <Check className="h-4 w-4" aria-hidden="true" />
            {data.status === "answered" ? "Risposta registrata" : "Saltata per oggi"}
          </Badge>
        ) : null}
      </div>

      <h2 className="mt-3 text-[22px] font-extrabold leading-snug text-[#0F172A]">
        {question.promptIt}
      </h2>

      {error ? (
        <div className="mt-3">
          <ErrorBanner message={error} />
        </div>
      ) : null}

      {isAnswered ? (
        <div className="mt-4 rounded-2xl border border-[#B6E5C6] bg-white p-4">
          <p className="text-[18px] font-bold text-[#14532D]">
            Oggi hai scelto:{" "}
            <span className="underline decoration-[#16A34A] decoration-2">
              {selectedOption?.labelIt ?? "La tua preferenza"}
            </span>
          </p>
          {affectedMessage ? (
            <p className="mt-1.5 text-[16px] text-[#292524]">{affectedMessage}</p>
          ) : null}
          {data.canReviseToday ? (
            <div className="mt-4">
              <Button
                variant="soft"
                onClick={() => {
                  setRevising(true);
                  setAffectedMessage(null);
                }}
              >
                <RefreshCw className="h-5 w-5" aria-hidden="true" />
                Cambia risposta di oggi
              </Button>
            </div>
          ) : null}
        </div>
      ) : isSkipped ? (
        <div className="mt-4 rounded-2xl border border-[#DFDBD0] bg-white p-4">
          <p className="text-[18px] text-[#292524]">
            Hai scelto di saltare la domanda di oggi. Nessun problema!
          </p>
          {data.canReviseToday ? (
            <div className="mt-4">
              <Button variant="soft" onClick={() => setRevising(true)}>
                Rispondi ora
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {question.options.map((opt, idx) => {
              const primaryTag = opt.interestMappings[0]?.tag;
              const theme = primaryTag ? CATEGORY_THEMES[primaryTag] : undefined;
              const cardColor = theme
                ? `${theme.bg} ${theme.border} ${theme.text}`
                : CARD_BG_FALLBACKS[idx % CARD_BG_FALLBACKS.length]!;
              const isSelected = data.selectedOptionId === opt.optionId;

              return (
                <button
                  key={opt.optionId}
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSelectOption(opt)}
                  aria-pressed={isSelected}
                  className={`flex min-h-[116px] flex-col items-center justify-center gap-2 rounded-2xl border-2 p-3.5 text-center transition-transform hover:scale-[1.01] active:scale-[0.99] cursor-pointer disabled:opacity-60 ${cardColor} ${
                    isSelected ? "ring-4 ring-[#1B5E4A]" : ""
                  }`}
                >
                  <DailyQuestionIllustration
                    tag={primaryTag}
                    altText={opt.altTextIt}
                  />
                  <span className="text-[18px] font-extrabold leading-tight">
                    {opt.labelIt}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSkip()}
              className="min-h-[48px] rounded-xl px-3 py-2 text-[17px] font-bold text-[#44403C] underline underline-offset-4 hover:bg-black/5 cursor-pointer"
            >
              Salta per oggi
            </button>
            {revising ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => setRevising(false)}
                className="min-h-[48px] rounded-xl px-3 py-2 text-[17px] font-bold text-[#1B5E4A] hover:bg-black/5 cursor-pointer"
              >
                Annulla modifica
              </button>
            ) : null}
          </div>
        </>
      )}
    </Card>
  );
}
