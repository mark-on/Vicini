"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Compass, Map as MapIcon, Sparkles } from "lucide-react";
import {
  INTEREST_TAGS,
  type EventSummaryDTO,
  type InterestTag,
  type Neighborhood,
} from "@/contracts";
import { SeniorShell } from "@/components/layout/SeniorShell";
import { useApp } from "@/components/layout/AppContext";
import {
  Badge,
  Card,
  ConfirmDialog,
  ErrorBanner,
  LoadingCard,
  SegmentedControl,
} from "@/components/ui/Primitives";
import { DiscoverMapSection } from "@/components/map/DiscoverMapSection";
import { EventCard } from "@/components/events/EventCard";
import { EventDetailModal } from "@/components/events/EventDetailModal";
import { viciniApi, ViciniApiError } from "@/lib/api-client";
import { getInterestLabel } from "@/lib/format";

type ScopriTab = "attivita" | "mappa";

export default function ScopriPage() {
  const { sessionUser, loadingSession, refreshCounts, showToast } = useApp();
  const [activeTab, setActiveTab] = useState<ScopriTab>("attivita");
  const [events, setEvents] = useState<EventSummaryDTO[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<InterestTag | "all">(
    "all",
  );
  const [neighborhoodFilter, setNeighborhoodFilter] = useState<
    Neighborhood | "all"
  >("all");
  const [userInterests, setUserInterests] = useState<InterestTag[]>([]);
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
      const [evtRes, profRes] = await Promise.all([
        viciniApi.listEvents({
          scope: "upcoming",
          category: categoryFilter === "all" ? undefined : categoryFilter,
          neighborhood:
            neighborhoodFilter === "all" ? undefined : neighborhoodFilter,
        }),
        viciniApi.getProfile(),
      ]);
      setEvents(evtRes.data.events);
      setUserInterests(profRes.data.explicitInterests);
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

  const recommendedEvents = useMemo(() => {
    const openEvents = events.filter(
      (e) => e.viewerStatus === "none" && e.spotsRemaining > 0,
    );
    const matching = openEvents.filter((e) =>
      userInterests.includes(e.categoryTag),
    );
    const gentleNew = openEvents.filter(
      (e) => !userInterests.includes(e.categoryTag),
    );
    return [...matching.slice(0, 2), ...gentleNew.slice(0, 2)].slice(0, 3);
  }, [events, userInterests]);

  async function handleJoin(event: EventSummaryDTO) {
    setBusyEventId(event.id);
    try {
      await viciniApi.joinEvent(event.id);
      showToast(`Ti sei iscritto a "${event.title}"!`, "success");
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
      await viciniApi.leaveEvent(leaveTarget.id);
      showToast(`Hai lasciato "${leaveTarget.title}".`, "info");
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
      <div className="space-y-5">
        <header>
          <h1 className="flex items-center gap-2.5 text-[30px] font-extrabold text-[#0F172A]">
            <Compass className="h-8 w-8 text-[#1B5E4A]" aria-hidden="true" />
            Scopri
          </h1>
          <p className="mt-1 text-[17px] text-[#44403C]">
            Esplora attività vicino a te, scopri nuovi hobby e partecipa agli incontri di quartiere.
          </p>
        </header>

        {/* Single-row accessible navigation control */}
        <SegmentedControl<ScopriTab>
          ariaLabel="Sezioni di Scopri"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            {
              value: "attivita",
              label: "Attività",
              icon: <Sparkles className="h-5 w-5" aria-hidden="true" />,
            },
            {
              value: "mappa",
              label: "Mappa",
              icon: <MapIcon className="h-5 w-5" aria-hidden="true" />,
            },
          ]}
        />

        {error ? (
          <ErrorBanner message={error} onRetry={() => void loadScopri()} />
        ) : null}

        {/* Category filter for Attività / Mappa */}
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
            Tutte le categorie
          </button>
          {INTEREST_TAGS.slice(0, 7).map((tag) => (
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

        {loading ? (
          <LoadingCard label="Caricamento attività e mappa..." />
        ) : activeTab === "mappa" ? (
          <DiscoverMapSection
            events={events}
            initialNeighborhood={neighborhoodFilter}
            defaultView="map"
            busyEventId={busyEventId}
            onNeighborhoodChange={setNeighborhoodFilter}
            onInspectEvent={(evt) => setInspectEventId(evt.id)}
            onJoinEvent={(evt) => void handleJoin(evt)}
            onLeaveEvent={(evt) => setLeaveTarget(evt)}
          />
        ) : (
          <div className="space-y-6">
            <DiscoverMapSection
              events={events}
              initialNeighborhood={neighborhoodFilter}
              defaultView="map"
              busyEventId={busyEventId}
              onNeighborhoodChange={setNeighborhoodFilter}
              onInspectEvent={(evt) => setInspectEventId(evt.id)}
              onJoinEvent={(evt) => void handleJoin(evt)}
              onLeaveEvent={(evt) => setLeaveTarget(evt)}
            />

            <section aria-label="Consigliati per te" className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[23px] font-extrabold text-[#0F172A]">
                  Consigliati per te
                </h2>
                <Badge tone="peach">Hobby e nuovi incontri</Badge>
              </div>

              {recommendedEvents.length === 0 ? (
                <Card tone="white" className="space-y-3">
                  <p className="text-[18px] text-[#44403C]">
                    Sei già iscritto alle attività principali oppure non ci sono nuovi eventi con questi filtri.
                  </p>
                  <Link
                    href="/vic"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#C4B5FD] bg-[#EFEAFE] px-4 py-2 text-[17px] font-bold text-[#2E1065] hover:bg-[#E2D8FC]"
                  >
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                    Chiedi a Vic un evento per fare nuove conoscenze
                  </Link>
                </Card>
              ) : (
                <div className="space-y-4">
                  {recommendedEvents.map((evt) => {
                    const isNewHobby = !userInterests.includes(evt.categoryTag);
                    return (
                      <EventCard
                        key={evt.id}
                        event={evt}
                        highlightBadge={
                          isNewHobby
                            ? "Nuovo hobby da provare"
                            : "Incontro di quartiere"
                        }
                        busy={busyEventId === evt.id}
                        onInspect={(e) => setInspectEventId(e.id)}
                        onJoin={(e) => void handleJoin(e)}
                        onLeave={(e) => setLeaveTarget(e)}
                      />
                    );
                  })}
                </div>
              )}
            </section>
          </div>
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
        title="Vuoi lasciare questo evento?"
        description={
          leaveTarget
            ? `Il tuo posto per "${leaveTarget.title}" tornerà disponibile per altre persone del quartiere.`
            : ""
        }
        confirmLabel="Sì, lascia evento"
        cancelLabel="Torna indietro"
        confirmVariant="danger"
        busy={Boolean(busyEventId)}
        onConfirm={() => void confirmLeave()}
        onCancel={() => setLeaveTarget(null)}
      />
    </SeniorShell>
  );
}
