"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Calendar, Lightbulb, Plus, X } from "lucide-react";
import type { EventSummaryDTO } from "@/contracts";
import { CaregiverShell } from "@/components/layout/CaregiverShell";
import { useApp } from "@/components/layout/AppContext";
import {
  CaregiverAccessRevokedCard,
  CaregiverScopeLockedBox,
  NonClinicalDisclaimer,
} from "@/components/caregiver/CaregiverConsentGate";
import {
  Badge,
  Button,
  Card,
  DemoLabel,
  EmptyState,
  LoadingCard,
  SegmentedControl,
} from "@/components/ui/Primitives";
import { EventCard } from "@/components/events/EventCard";
import { EventDetailModal } from "@/components/events/EventDetailModal";
import {
  addCaregiverSuggestion,
  readCaregiverSuggestions,
  type CaregiverSuggestedActivity,
} from "@/lib/caregiver-consent";
import { viciniApi } from "@/lib/api-client";

type CaregiverAttivitaTab = "prossime" | "storico";

export default function CaregiverAttivitaPage() {
  const { caregiverConsent, showToast } = useApp();
  const [tab, setTab] = useState<CaregiverAttivitaTab>("prossime");
  const [events, setEvents] = useState<EventSummaryDTO[]>([]);
  const [pastEvents, setPastEvents] = useState<EventSummaryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestionTitle, setSuggestionTitle] = useState("");
  const [suggestionNote, setSuggestionNote] = useState("");
  const [suggestions, setSuggestions] = useState<CaregiverSuggestedActivity[]>(
    () => readCaregiverSuggestions(),
  );

  const loadActivities = useCallback(async () => {
    setLoading(true);
    try {
      const [mineRes, pastRes] = await Promise.all([
        viciniApi.listEvents({ scope: "mine" }),
        viciniApi.listEvents({ scope: "past" }),
      ]);
      setEvents(mineRes.data.events);
      setPastEvents(pastRes.data.events);
    } finally {
      setLoading(false);
    }
  }, []);

  const [nowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadActivities();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadActivities]);

  const upcomingList = useMemo(
    () => events.filter((e) => Date.parse(e.startsAt) > nowMs),
    [events, nowMs],
  );

  function handleSaveSuggestion(e: React.FormEvent) {
    e.preventDefault();
    if (suggestionTitle.trim().length < 3) return;
    const updated = addCaregiverSuggestion({
      title: suggestionTitle.trim(),
      noteIt:
        suggestionNote.trim() ||
        "Suggerimento gentile da Luca: Maria deciderà liberamente se partecipare.",
      categoryLabel: "Proposta familiare",
    });
    setSuggestions(updated);
    setSuggestionTitle("");
    setSuggestionNote("");
    setSuggestOpen(false);
    showToast(
      "Suggerimento salvato (demo). Maria resterà sempre libera di accettare.",
      "success",
    );
  }

  return (
    <CaregiverShell>
      <div className="space-y-5">
        <header>
          <h1 className="flex items-center gap-2.5 text-[30px] font-extrabold text-[#0F172A]">
            <Calendar className="h-8 w-8 text-[#1B5E4A]" aria-hidden="true" />
            Attività
          </h1>
          <p className="mt-1 text-[17px] text-[#44403C]">
            Calendario delle attività autorizzate e proposte non vincolanti per Maria.
          </p>
        </header>

        {!caregiverConsent.caregiverAccessEnabled ? (
          <CaregiverAccessRevokedCard />
        ) : !caregiverConsent.shareUpcomingEvents ? (
          <CaregiverScopeLockedBox label="Elenco attività di Maria" />
        ) : (
          <>
            <SegmentedControl<CaregiverAttivitaTab>
              ariaLabel="Filtra attività"
              value={tab}
              onChange={setTab}
              options={[
                { value: "prossime", label: "Prossime" },
                { value: "storico", label: "Storico" },
              ]}
            />

            {loading ? (
              <LoadingCard />
            ) : tab === "prossime" ? (
              upcomingList.length === 0 ? (
                <EmptyState
                  title="Nessuna attività in programma"
                  description="Quando Maria si iscriverà a un evento, comparirà qui secondo i suoi consensi."
                />
              ) : (
                <div className="space-y-3">
                  {upcomingList.map((evt) => (
                    <EventCard
                      key={evt.id}
                      event={evt}
                      compact
                      onInspect={(e) => setInspectId(e.id)}
                    />
                  ))}
                </div>
              )
            ) : pastEvents.length === 0 ? (
              <EmptyState
                title="Nessuna attività nello storico"
                description="Gli incontri conclusi compariranno in questa sezione."
              />
            ) : (
              <div className="space-y-3">
                {pastEvents.map((evt) => (
                  <EventCard
                    key={evt.id}
                    event={evt}
                    compact
                    onInspect={(e) => setInspectId(e.id)}
                  />
                ))}
              </div>
            )}

            {/* + Suggerisci attività */}
            <Button
              variant="lavender"
              size="lg"
              fullWidth
              onClick={() => setSuggestOpen(true)}
              className="rounded-full min-h-[58px]"
            >
              <Plus className="h-6 w-6" aria-hidden="true" />
              Suggerisci attività
            </Button>

            {suggestions.length > 0 ? (
              <section aria-label="Attività suggerite da Luca" className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[20px] font-extrabold text-[#0F172A]">
                    I tuoi suggerimenti inviati
                  </h2>
                  <DemoLabel text="Locale demo" />
                </div>
                {suggestions.map((s) => (
                  <Card key={s.id} tone="lavender" className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[19px] font-extrabold text-[#2E1065]">
                        {s.title}
                      </p>
                      <Badge tone="sage">In attesa di Maria</Badge>
                    </div>
                    <p className="text-[16px] text-[#3B0764]">{s.noteIt}</p>
                  </Card>
                ))}
              </section>
            ) : null}

            {/* Suggerimento di Vic */}
            <Card tone="peach" className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[20px] font-extrabold text-[#7C2D12]">
                  <Lightbulb className="h-6 w-6 text-[#D97706]" aria-hidden="true" />
                  Suggerimento di Vic
                </span>
                <DemoLabel text="Suggerimento demo" />
              </div>
              <p className="text-[18px] text-[#292524]">
                Un laboratorio di ceramica o pittura in piccolo gruppo potrebbe piacere a Maria, in base ai suoi interessi per l&apos;arte. Nessuna iscrizione avviene senza il suo consenso.
              </p>
            </Card>

            <NonClinicalDisclaimer />
          </>
        )}
      </div>

      <EventDetailModal
        eventId={inspectId}
        onClose={() => setInspectId(null)}
      />

      {suggestOpen ? (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="suggest-activity-title"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#DFDBD0] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <h2
                id="suggest-activity-title"
                className="text-[22px] font-extrabold text-[#0F172A]"
              >
                Suggerisci un&apos;attività a Maria
              </h2>
              <button
                type="button"
                onClick={() => setSuggestOpen(false)}
                aria-label="Chiudi modulo suggerimento"
                className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F3F1EA] cursor-pointer"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            <p className="mt-1 text-[16px] text-[#44403C]">
              È solo una proposta amichevole: Maria non viene mai iscritta automaticamente.
            </p>

            <form onSubmit={handleSaveSuggestion} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="cg-sug-title"
                  className="block text-[17px] font-bold text-[#0F172A]"
                >
                  Idea di attività
                </label>
                <input
                  id="cg-sug-title"
                  type="text"
                  required
                  minLength={3}
                  value={suggestionTitle}
                  onChange={(e) => setSuggestionTitle(e.target.value)}
                  placeholder="Es. Pomeriggio di lettura in biblioteca"
                  className="mt-1.5 min-h-[52px] w-full rounded-2xl border-2 border-[#CFCBC0] px-4 text-[18px]"
                />
              </div>
              <div>
                <label
                  htmlFor="cg-sug-note"
                  className="block text-[17px] font-bold text-[#0F172A]"
                >
                  Messaggio breve (facoltativo)
                </label>
                <textarea
                  id="cg-sug-note"
                  rows={2}
                  value={suggestionNote}
                  onChange={(e) => setSuggestionNote(e.target.value)}
                  placeholder="Es. Ho visto questo incontro tranquillo vicino casa..."
                  className="mt-1.5 w-full rounded-2xl border-2 border-[#CFCBC0] p-3.5 text-[18px]"
                />
              </div>
              <div className="flex flex-col gap-2.5 sm:flex-row-reverse">
                <Button type="submit" variant="primary" fullWidth>
                  Invia suggerimento
                </Button>
                <Button
                  variant="soft"
                  fullWidth
                  onClick={() => setSuggestOpen(false)}
                >
                  Annulla
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </CaregiverShell>
  );
}
