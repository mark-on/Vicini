"use client";

import React, { useCallback, useEffect, useState } from "react";
import { List, Map as MapIcon } from "lucide-react";
import {
  INTEREST_TAGS,
  type EventSummaryDTO,
  type InterestTag,
  type Neighborhood,
} from "@/contracts";
import { SeniorShell } from "@/components/layout/SeniorShell";
import { useApp } from "@/components/layout/AppContext";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  LoadingCard,
  SegmentedControl,
} from "@/components/ui/Primitives";
import { DiscoverMapSection } from "@/components/map/DiscoverMapSection";
import { EventCard } from "@/components/events/EventCard";
import { EventDetailModal } from "@/components/events/EventDetailModal";
import { viciniApi, ViciniApiError } from "@/lib/api-client";
import { getInterestLabel } from "@/lib/format";

type ScopriView = "elenco" | "mappa";

export default function ScopriPage() {
  const { sessionUser, loadingSession, refreshCounts, showToast } = useApp();
  const [activeView, setActiveView] = useState<ScopriView>("elenco");
  const [events, setEvents] = useState<EventSummaryDTO[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<InterestTag | "all">(
    "all",
  );
  const [neighborhoodFilter, setNeighborhoodFilter] = useState<
    Neighborhood | "all"
  >("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyEventId, setBusyEventId] = useState<string | null>(null);
  const [inspectEventId, setInspectEventId] = useState<string | null>(null);
  const [leaveTarget, setLeaveTarget] = useState<EventSummaryDTO | null>(null);

  const loadScopri = useCallback(async () => {
    if (!sessionUser) return;
    setLoading(true);
    setError(null);
    try {
      const evtRes = await viciniApi.listEvents({
        scope: "upcoming",
        category: categoryFilter === "all" ? undefined : categoryFilter,
        neighborhood:
          neighborhoodFilter === "all" ? undefined : neighborhoodFilter,
      });
      setEvents(evtRes.data.events);
    } catch (err) {
      setError(
        err instanceof ViciniApiError
          ? err.message
          : "Impossibile caricare le attività di quartiere.",
      );
    } finally {
      setLoading(false);
    }
  }, [sessionUser, categoryFilter, neighborhoodFilter]);

  useEffect(() => {
    if (loadingSession || !sessionUser) return;
    const timer = window.setTimeout(() => {
      void loadScopri();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadingSession, sessionUser, loadScopri]);

  async function handleJoin(event: EventSummaryDTO) {
    setBusyEventId(event.id);
    try {
      const res = await viciniApi.joinEvent(event.id);
      const demoNote = res.isDemoFallback ? " (modalità demo locale)" : "";
      showToast(`Ti sei iscritto a "${event.title}"${demoNote}!`, "success");
      await Promise.all([loadScopri(), refreshCounts()]);
    } catch (err) {
      showToast(
        err instanceof ViciniApiError
          ? err.message
          : "Impossibile partecipare in questo momento.",
        "error",
      );
    } finally {
      setBusyEventId(null);
    }
  }

  async function confirmLeave() {
    if (!leaveTarget) return;
    setBusyEventId(leaveTarget.id);
    try {
      const res = await viciniApi.leaveEvent(leaveTarget.id);
      const demoNote = res.isDemoFallback ? " (modalità demo locale)" : "";
      showToast(`Hai lasciato "${leaveTarget.title}"${demoNote}.`, "info");
      setLeaveTarget(null);
      await Promise.all([loadScopri(), refreshCounts()]);
    } catch (err) {
      showToast(
        err instanceof ViciniApiError
          ? err.message
          : "Impossibile lasciare l'evento.",
        "error",
      );
    } finally {
      setBusyEventId(null);
    }
  }

  return (
    <SeniorShell>
      <div className="space-y-4">
        <header>
          <h1 className="text-[30px] font-extrabold leading-tight text-[#0F172A]">
            Scopri
          </h1>
          <p className="mt-1 text-[18px] text-[#44403C]">
            Trova qualcosa da fare vicino a te
          </p>
        </header>

        {/* Prominent Elenco / Mappa segmented control (Elenco default) */}
        <SegmentedControl<ScopriView>
          ariaLabel="Modalità di visualizzazione Scopri"
          value={activeView}
          onChange={setActiveView}
          options={[
            {
              value: "elenco",
              label: "Elenco",
              icon: <List className="h-5 w-5" aria-hidden="true" />,
            },
            {
              value: "mappa",
              label: "Mappa",
              icon: <MapIcon className="h-5 w-5" aria-hidden="true" />,
            },
          ]}
        />

        {/* Accessible Category Filters */}
        <div
          role="group"
          aria-label="Filtra per categoria"
          className="vicini-no-scrollbar flex items-center gap-2 overflow-x-auto pb-1"
        >
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            aria-pressed={categoryFilter === "all"}
            className={`min-h-[48px] shrink-0 rounded-2xl border-2 px-4 text-[16px] font-bold cursor-pointer ${
              categoryFilter === "all"
                ? "border-[#1B5E4A] bg-[#1B5E4A] text-white"
                : "border-[#D8D4C9] bg-white text-[#1A1A1A]"
            }`}
          >
            Tutte
          </button>
          {INTEREST_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setCategoryFilter(tag)}
              aria-pressed={categoryFilter === tag}
              className={`min-h-[48px] shrink-0 rounded-2xl border-2 px-4 text-[16px] font-bold cursor-pointer ${
                categoryFilter === tag
                  ? "border-[#1B5E4A] bg-[#1B5E4A] text-white"
                  : "border-[#D8D4C9] bg-white text-[#1A1A1A]"
              }`}
            >
              {getInterestLabel(tag)}
            </button>
          ))}
        </div>

        {error ? (
          <ErrorBanner message={error} onRetry={() => void loadScopri()} />
        ) : null}

        {loading ? (
          <LoadingCard label="Caricamento attività..." />
        ) : activeView === "mappa" ? (
          <DiscoverMapSection
            events={events}
            initialNeighborhood={neighborhoodFilter}
            onNeighborhoodChange={setNeighborhoodFilter}
            onInspectEvent={(evt) => setInspectEventId(evt.id)}
            onSwitchToList={() => setActiveView("elenco")}
          />
        ) : events.length === 0 ? (
          <EmptyState
            title="Nessuna attività trovata"
            description="Prova a selezionare 'Tutte' per vedere tutti gli eventi vicino a te."
            action={
              categoryFilter !== "all" || neighborhoodFilter !== "all" ? (
                <Button
                  variant="soft"
                  onClick={() => {
                    setCategoryFilter("all");
                    setNeighborhoodFilter("all");
                  }}
                >
                  Mostra tutte le attività
                </Button>
              ) : undefined
            }
          />
        ) : (
          <section aria-label="Elenco degli eventi" className="space-y-3.5">
            {events.map((evt) => (
              <EventCard
                key={evt.id}
                event={evt}
                discover
                onInspect={(e) => setInspectEventId(e.id)}
              />
            ))}
          </section>
        )}
      </div>

      <EventDetailModal
        eventId={inspectEventId}
        onClose={() => setInspectEventId(null)}
        onJoin={async (evt) => {
          await handleJoin(evt);
        }}
        onLeave={(evt) => {
          setInspectEventId(null);
          setLeaveTarget(evt);
        }}
      />

      <ConfirmDialog
        open={Boolean(leaveTarget)}
        title="Vuoi annullare la partecipazione?"
        description={
          leaveTarget
            ? `Il tuo posto per "${leaveTarget.title}" tornerà disponibile per altre persone del quartiere.`
            : ""
        }
        confirmLabel="Sì, annulla partecipazione"
        cancelLabel="Torna indietro"
        confirmVariant="danger"
        busy={Boolean(busyEventId)}
        onConfirm={() => void confirmLeave()}
        onCancel={() => setLeaveTarget(null)}
      />
    </SeniorShell>
  );
}
