"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Compass,
  Map as MapIcon,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";
import {
  INTEREST_TAGS,
  type DiscoverablePersonDTO,
  type EventSummaryDTO,
  type InterestTag,
  type Neighborhood,
} from "@/contracts";
import { SeniorShell } from "@/components/layout/SeniorShell";
import { useApp } from "@/components/layout/AppContext";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DemoLabel,
  ErrorBanner,
  LoadingCard,
  SegmentedControl,
} from "@/components/ui/Primitives";
import { DiscoverMapSection } from "@/components/map/DiscoverMapSection";
import { EventCard } from "@/components/events/EventCard";
import { EventDetailModal } from "@/components/events/EventDetailModal";
import { viciniApi, ViciniApiError } from "@/lib/api-client";
import { getInterestLabel, getNeighborhoodLabel } from "@/lib/format";

type ScopriTab = "attivita" | "persone" | "mappa";
type PeopleFetchState =
  | { status: "loading" }
  | { status: "ready"; people: DiscoverablePersonDTO[]; isDemoMock: boolean }
  | { status: "unavailable" }
  | { status: "error"; message: string };

export default function ScopriPage() {
  const { sessionUser, loadingSession, counts, refreshCounts, showToast } =
    useApp();
  const [activeTab, setActiveTab] = useState<ScopriTab>("attivita");
  const [events, setEvents] = useState<EventSummaryDTO[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<InterestTag | "all">(
    "all",
  );
  const [neighborhoodFilter, setNeighborhoodFilter] = useState<
    Neighborhood | "all"
  >("all");
  const [userInterests, setUserInterests] = useState<InterestTag[]>([]);
  const [connectedOrPendingIds, setConnectedOrPendingIds] = useState<
    Set<string>
  >(new Set());
  const [peopleState, setPeopleState] = useState<PeopleFetchState>({
    status: "loading",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyEventId, setBusyEventId] = useState<string | null>(null);
  const [busyPersonId, setBusyPersonId] = useState<string | null>(null);
  const [inspectEventId, setInspectEventId] = useState<string | null>(null);
  const [leaveTarget, setLeaveTarget] = useState<EventSummaryDTO | null>(null);
  const [connectTarget, setConnectTarget] =
    useState<DiscoverablePersonDTO | null>(null);

  const loadDiscoverablePeople = useCallback(async () => {
    setPeopleState({ status: "loading" });
    try {
      const res = await viciniApi.listDiscoverablePeople();
      setPeopleState({
        status: "ready",
        people: res.data.people,
        isDemoMock: res.isDemoFallback,
      });
    } catch (err) {
      if (
        err instanceof ViciniApiError &&
        (err.code === "ENDPOINT_UNAVAILABLE" || err.status === 404)
      ) {
        setPeopleState({ status: "unavailable" });
        return;
      }
      setPeopleState({
        status: "error",
        message:
          err instanceof ViciniApiError
            ? err.message
            : "Impossibile caricare l'elenco delle persone scopribili.",
      });
    }
  }, []);

  const loadScopri = useCallback(async () => {
    if (!sessionUser) return;
    setLoading(true);
    setError(null);
    try {
      const [evtRes, profRes, connRes] = await Promise.all([
        viciniApi.listEvents({
          scope: "upcoming",
          category: categoryFilter === "all" ? undefined : categoryFilter,
          neighborhood:
            neighborhoodFilter === "all" ? undefined : neighborhoodFilter,
        }),
        viciniApi.getProfile(),
        viciniApi.listConnections(),
      ]);
      setEvents(evtRes.data.events);
      setUserInterests(profRes.data.explicitInterests);

      const ids = new Set<string>([sessionUser.userId]);
      for (const c of [
        ...connRes.data.accepted,
        ...connRes.data.pendingSent,
        ...connRes.data.pendingReceived,
      ]) {
        ids.add(c.otherUserId);
      }
      setConnectedOrPendingIds(ids);
      await loadDiscoverablePeople();
    } catch (err) {
      setError(
        err instanceof ViciniApiError
          ? err.message
          : "Impossibile caricare le attività di quartiere.",
      );
    } finally {
      setLoading(false);
    }
  }, [sessionUser, categoryFilter, neighborhoodFilter, loadDiscoverablePeople]);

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

  const availablePeople = useMemo(() => {
    if (peopleState.status !== "ready") return [];
    return peopleState.people.filter(
      (p) => !connectedOrPendingIds.has(p.userId),
    );
  }, [peopleState, connectedOrPendingIds]);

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

  async function confirmConnect() {
    if (!connectTarget) return;
    setBusyPersonId(connectTarget.userId);
    try {
      await viciniApi.requestConnection(connectTarget.userId);
      showToast(
        `Richiesta di conoscenza inviata a ${connectTarget.displayName}.`,
        "success",
      );
      setConnectTarget(null);
      await Promise.all([loadScopri(), refreshCounts()]);
    } catch (err) {
      showToast(
        err instanceof ViciniApiError
          ? err.message
          : "Non è stato possibile inviare la richiesta.",
        "error",
      );
      setConnectTarget(null);
    } finally {
      setBusyPersonId(null);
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
            Esplora attività vicino a te, scopri nuovi hobby e conosci persone affini.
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
              value: "persone",
              label: "Persone",
              icon: <Users className="h-5 w-5" aria-hidden="true" />,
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

        {/* Category filter for Attività / Mappa (clean no-scrollbar strip) */}
        {activeTab !== "persone" ? (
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
        ) : null}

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
        ) : activeTab === "attivita" ? (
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
                <Card tone="white">
                  <p className="text-[18px] text-[#44403C]">
                    Sei già iscritto alle attività principali oppure non ci sono nuovi eventi con questi filtri.
                  </p>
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
                            : "In linea con i tuoi interessi"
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
        ) : (
          /* Persone tab: strictly server-authorized, LLM-independent manual discovery */
          <section
            aria-label="Persone da conoscere nel quartiere"
            className="space-y-4"
          >
            <Card tone="sky">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[21px] font-extrabold text-[#0F172A]">
                  Persone affini vicino a te
                </h2>
                {peopleState.status === "ready" && peopleState.isDemoMock ? (
                  <DemoLabel text="Preview mock locale" />
                ) : (
                  <Badge tone="sage">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    Solo profili con consenso
                  </Badge>
                )}
              </div>
              <p className="mt-1.5 text-[17px] text-[#1E3A8A]">
                Mostriamo esclusivamente persone autorizzate dal server che hanno attivato il consenso per farsi conoscere nel quartiere.
              </p>
            </Card>

            {peopleState.status === "loading" ? (
              <LoadingCard label="Caricamento persone scopribili..." />
            ) : peopleState.status === "error" ? (
              <ErrorBanner
                message={peopleState.message}
                onRetry={() => void loadDiscoverablePeople()}
              />
            ) : peopleState.status === "unavailable" ? (
              <Card tone="white" className="space-y-4">
                <h3 className="text-[21px] font-extrabold text-[#0F172A]">
                  Elenco manuale persone in attesa di attivazione sul server
                </h3>
                <p className="text-[18px] leading-relaxed text-[#292524]">
                  Per garantire il rispetto del consenso di visibilità senza mostrare profili inventati né usare l&apos;AI durante la navigazione manuale, questa sezione richiede l&apos;endpoint server <code>GET /api/people/discoverable</code>.
                </p>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Link
                    href="/profilo#conoscenze"
                    className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-[#1B5E4A] bg-[#E6F6EC] px-4 py-2.5 text-[17px] font-bold text-[#14532D] hover:bg-[#D5EEDF]"
                  >
                    <Users className="h-5 w-5" aria-hidden="true" />
                    Le mie conoscenze ({counts.connectionsCount})
                  </Link>
                  <Link
                    href="/vic"
                    className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-[#C4B5FD] bg-[#EFEAFE] px-4 py-2.5 text-[17px] font-bold text-[#2E1065] hover:bg-[#E2D8FC]"
                  >
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                    Scopri persone con Vic
                  </Link>
                </div>
              </Card>
            ) : availablePeople.length === 0 ? (
              <Card tone="white">
                <p className="text-[18px] text-[#292524]">
                  Al momento non ci sono nuove persone scopribili con consenso attivo nel tuo quartiere.
                </p>
              </Card>
            ) : (
              availablePeople.map((person) => (
                <Card key={person.userId} tone="white" className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-[22px] font-extrabold text-[#0F172A]">
                        {person.displayName}
                      </h3>
                      <p className="text-[17px] text-[#44403C]">
                        {getNeighborhoodLabel(person.neighborhood)} ·{" "}
                        {person.ageRange} anni
                      </p>
                    </div>
                    <Badge tone="sage">Scopribile</Badge>
                  </div>

                  {person.bioIt ? (
                    <p className="text-[18px] text-[#292524]">{person.bioIt}</p>
                  ) : null}

                  {person.sharedInterests.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {person.sharedInterests.map((tag) => (
                        <Badge key={tag} tone="lavender">
                          {getInterestLabel(tag)}
                        </Badge>
                      ))}
                    </div>
                  ) : null}

                  <Button
                    variant="primary"
                    fullWidth
                    disabled={busyPersonId === person.userId}
                    onClick={() => setConnectTarget(person)}
                  >
                    <UserPlus className="h-5 w-5" aria-hidden="true" />
                    Chiedi di conoscervi
                  </Button>
                </Card>
              ))
            )}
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

      <ConfirmDialog
        open={Boolean(connectTarget)}
        title="Invia richiesta di conoscenza?"
        description={
          connectTarget
            ? `${connectTarget.displayName} riceverà la tua richiesta e potrà accettarla con calma quando preferisce.`
            : ""
        }
        confirmLabel="Sì, invia richiesta"
        cancelLabel="Torna indietro"
        busy={Boolean(busyPersonId)}
        onConfirm={() => void confirmConnect()}
        onCancel={() => setConnectTarget(null)}
      />
    </SeniorShell>
  );
}
