"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Calendar, Check, Mail, Plus, X } from "lucide-react";
import type {
  ConnectionSummaryDTO,
  EventInvitationDTO,
  EventSummaryDTO,
} from "@/contracts";
import { SeniorShell } from "@/components/layout/SeniorShell";
import { useApp } from "@/components/layout/AppContext";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  LoadingCard,
  SegmentedControl,
} from "@/components/ui/Primitives";
import { EventCard } from "@/components/events/EventCard";
import { EventDetailModal } from "@/components/events/EventDetailModal";
import { CreateEventModal } from "@/components/events/CreateEventModal";
import { viciniApi, ViciniApiError } from "@/lib/api-client";
import {
  formatEventDateTile,
  formatEventTimeRangeIt,
  getNeighborhoodLabel,
} from "@/lib/format";

type EventiTab = "miei" | "suggeriti";

export default function EventiPage() {
  const { sessionUser, loadingSession, refreshCounts, showToast } = useApp();
  const [activeTab, setActiveTab] = useState<EventiTab>("miei");
  const [myEvents, setMyEvents] = useState<EventSummaryDTO[]>([]);
  const [allUpcoming, setAllUpcoming] = useState<EventSummaryDTO[]>([]);
  const [invitations, setInvitations] = useState<EventInvitationDTO[]>([]);
  const [connections, setConnections] = useState<ConnectionSummaryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<"accept" | "decline" | null>(null);
  const [invitationError, setInvitationError] = useState<string | null>(null);
  const [inspectEventId, setInspectEventId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [leaveTarget, setLeaveTarget] = useState<EventSummaryDTO | null>(null);

  const loadEventsData = useCallback(async () => {
    if (!sessionUser) return;
    setLoading(true);
    setError(null);
    try {
      const [mineRes, upRes, invRes, connRes] = await Promise.all([
        viciniApi.listEvents({ scope: "mine" }),
        viciniApi.listEvents({ scope: "upcoming" }),
        viciniApi.listInvitations("received"),
        viciniApi.listConnections(),
      ]);
      setMyEvents(mineRes.data.events);
      setAllUpcoming(upRes.data.events);
      setInvitations(invRes.data.invitations);
      setConnections(connRes.data.accepted);
      await refreshCounts();
    } catch (err) {
      setError(
        err instanceof ViciniApiError
          ? err.message
          : "Non riusciamo a caricare i tuoi eventi in questo momento.",
      );
    } finally {
      setLoading(false);
    }
  }, [sessionUser, refreshCounts]);

  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setNowMs(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (loadingSession || !sessionUser) return;
    const timer = window.setTimeout(() => {
      void loadEventsData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadingSession, sessionUser, loadEventsData]);

  const upcomingMine = useMemo(
    () =>
      nowMs === null
        ? myEvents
        : myEvents.filter((e) => Date.parse(e.startsAt) > nowMs),
    [myEvents, nowMs],
  );

  const pendingInvitations = useMemo(
    () => invitations.filter((i) => i.status === "pending"),
    [invitations],
  );

  const recommendedEvents = useMemo(
    () =>
      allUpcoming.filter(
        (e) => e.viewerStatus === "none" && e.spotsRemaining > 0,
      ),
    [allUpcoming],
  );

  async function handleJoin(event: EventSummaryDTO) {
    setBusyId(event.id);
    try {
      await viciniApi.joinEvent(event.id);
      showToast(`Ti sei iscritto a "${event.title}"!`, "success");
      await loadEventsData();
    } catch (err) {
      showToast(
        err instanceof ViciniApiError
          ? err.message
          : "Impossibile partecipare all'evento.",
        "error",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmLeave() {
    if (!leaveTarget) return;
    setBusyId(leaveTarget.id);
    try {
      await viciniApi.leaveEvent(leaveTarget.id);
      showToast(`Hai lasciato "${leaveTarget.title}".`, "info");
      setLeaveTarget(null);
      await loadEventsData();
    } catch (err) {
      showToast(
        err instanceof ViciniApiError
          ? err.message
          : "Impossibile lasciare l'evento.",
        "error",
      );
      setLeaveTarget(null);
    } finally {
      setBusyId(null);
    }
  }

  async function handleRespondInvitation(
    inv: EventInvitationDTO,
    action: "accept" | "decline",
  ) {
    if (busyId) return;
    setBusyId(inv.id);
    setBusyAction(action);
    setInvitationError(null);
    try {
      const res = await viciniApi.respondInvitation(inv.id, action);
      const demoSuffix = res.isDemoFallback ? " (modalità demo locale)" : "";
      showToast(
        action === "accept"
          ? `Invito accettato per "${inv.eventTitle}"${demoSuffix}!`
          : `Invito per "${inv.eventTitle}" rifiutato${demoSuffix}.`,
        action === "accept" ? "success" : "info",
      );
      await loadEventsData();
    } catch (err) {
      if (err instanceof ViciniApiError && err.code === "NOT_CONNECTED") {
        showToast("Questo invito non è più disponibile. Ho aggiornato gli inviti.", "info");
        await loadEventsData();
        return;
      }
      const msg =
        err instanceof ViciniApiError
          ? err.message
          : "Impossibile rispondere all'invito. Riprova tra poco.";
      setInvitationError(msg);
      showToast(msg, "error");
    } finally {
      setBusyId(null);
      setBusyAction(null);
    }
  }

  return (
    <SeniorShell>
      <div className="space-y-5">
        <header>
          <h1 className="flex items-center gap-2.5 text-[30px] font-extrabold text-[#0F172A]">
            <Calendar className="h-8 w-8 text-[#1B5E4A]" aria-hidden="true" />
            Eventi
          </h1>
          <p className="mt-1 text-[17px] text-[#44403C]">
            I tuoi prossimi appuntamenti, gli inviti ricevuti e nuove attività consigliate.
          </p>
        </header>

        <SegmentedControl<EventiTab>
          ariaLabel="Visualizzazione eventi"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            {
              value: "miei",
              label: "I miei eventi",
              badgeCount: pendingInvitations.length,
            },
            {
              value: "suggeriti",
              label: "Suggeriti",
            },
          ]}
        />

        {error ? (
          <ErrorBanner message={error} onRetry={() => void loadEventsData()} />
        ) : null}

        {loading ? (
          <LoadingCard label="Caricamento eventi e inviti..." />
        ) : activeTab === "miei" ? (
          <div className="space-y-6">
            {/* Prossimi appuntamenti */}
            <section aria-label="Prossimi appuntamenti" className="space-y-3">
              <h2 className="text-[22px] font-extrabold text-[#0F172A]">
                Prossimi appuntamenti
              </h2>

              {upcomingMine.length === 0 ? (
                <EmptyState
                  title="Nessun appuntamento in programma"
                  description="Puoi partecipare a un'attività consigliata qui sotto oppure crearne una tu."
                />
              ) : (
                <div className="space-y-3">
                  {upcomingMine.map((evt) => (
                    <EventCard
                      key={evt.id}
                      event={evt}
                      compact
                      busy={busyId === evt.id}
                      onInspect={(e) => setInspectEventId(e.id)}
                      onLeave={setLeaveTarget}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Inviti ricevuti */}
            <section id="inviti" aria-label="Inviti ricevuti" className="space-y-3">
              <Card tone="lavender" className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-[21px] font-extrabold text-[#2E1065]">
                    <Mail className="h-6 w-6" aria-hidden="true" />
                    Inviti ricevuti
                  </h2>
                  <span className="inline-flex min-w-[32px] items-center justify-center rounded-full bg-[#B91C1C] px-2.5 py-0.5 text-[16px] font-extrabold text-white">
                    {pendingInvitations.length}
                  </span>
                </div>

                {invitationError ? (
                  <ErrorBanner
                    message={invitationError}
                    onRetry={() => {
                      setInvitationError(null);
                      void loadEventsData();
                    }}
                  />
                ) : null}

                {pendingInvitations.length === 0 ? (
                  <p className="text-[17px] text-[#3B0764]">
                    Non hai inviti in attesa al momento.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {pendingInvitations.map((inv) => {
                      const tile = formatEventDateTile(inv.eventStartsAt);
                      const isThisBusy = busyId === inv.id;
                      return (
                        <div
                          key={inv.id}
                          className="rounded-2xl border border-[#C9B7FA] bg-white p-4 space-y-3"
                        >
                          <div>
                            <Badge tone="peach">
                              Invito da {inv.inviterDisplayName}
                            </Badge>
                            <h3 className="mt-1.5 text-[20px] font-extrabold text-[#0F172A]">
                              {inv.eventTitle}
                            </h3>
                            <p className="mt-1 text-[16px] text-[#44403C]">
                              {tile.weekday} {tile.dayMonth} ·{" "}
                              {formatEventTimeRangeIt(
                                inv.eventStartsAt,
                                inv.eventEndsAt,
                              )}
                            </p>
                            <p className="text-[16px] text-[#44403C]">
                              {inv.eventLocationLabel} (
                              {getNeighborhoodLabel(inv.eventNeighborhood)})
                            </p>
                          </div>

                          <div className="flex flex-col gap-2.5 sm:flex-row">
                            <Button
                              variant="primary"
                              fullWidth
                              disabled={Boolean(busyId)}
                              onClick={() =>
                                void handleRespondInvitation(inv, "accept")
                              }
                            >
                              <Check className="h-5 w-5" />
                              {isThisBusy && busyAction === "accept"
                                ? "Accetto..."
                                : "Accetta invito"}
                            </Button>
                            <Button
                              variant="soft"
                              fullWidth
                              disabled={Boolean(busyId)}
                              onClick={() =>
                                void handleRespondInvitation(inv, "decline")
                              }
                            >
                              <X className="h-5 w-5" />
                              {isThisBusy && busyAction === "decline"
                                ? "Rifiuto..."
                                : "Rifiuta"}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </section>

            {/* Primary CTA: Crea un evento */}
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => setCreateOpen(true)}
              className="rounded-full min-h-[60px] text-[20px]"
            >
              <Plus className="h-6 w-6" aria-hidden="true" />
              Crea un evento
            </Button>

            {/* Recommended Events below personal activities */}
            <section
              aria-label="Eventi consigliati per te"
              className="space-y-3.5 pt-2"
            >
              <h2 className="text-[22px] font-extrabold text-[#0F172A]">
                Eventi consigliati per te
              </h2>
              {recommendedEvents.length === 0 ? (
                <Card tone="white">
                  <p className="text-[17px] text-[#44403C]">
                    Al momento non ci sono altri eventi aperti da consigliare.
                  </p>
                </Card>
              ) : (
                <div className="space-y-4">
                  {recommendedEvents.map((evt) => (
                    <EventCard
                      key={evt.id}
                      event={evt}
                      busy={busyId === evt.id}
                      onInspect={(e) => setInspectEventId(e.id)}
                      onJoin={(e) => void handleJoin(e)}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : (
          /* Suggeriti tab */
          <section aria-label="Tutti gli eventi suggeriti" className="space-y-4">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => setCreateOpen(true)}
              className="rounded-full"
            >
              <Plus className="h-6 w-6" aria-hidden="true" />
              Crea un evento
            </Button>

            {recommendedEvents.length === 0 ? (
              <EmptyState
                title="Nessun nuovo evento suggerito"
                description="Sei già iscritto a tutti gli eventi disponibili in questo momento."
              />
            ) : (
              recommendedEvents.map((evt) => (
                <EventCard
                  key={evt.id}
                  event={evt}
                  busy={busyId === evt.id}
                  onInspect={(e) => setInspectEventId(e.id)}
                  onJoin={(e) => void handleJoin(e)}
                />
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

      <CreateEventModal
        open={createOpen}
        connections={connections}
        onClose={() => setCreateOpen(false)}
        onCreated={async ({ isDemoFallback }) => {
          showToast(
            isDemoFallback
              ? "Evento creato e pubblicato (modalità demo locale)!"
              : "Evento creato e pubblicato con successo!",
            "success",
          );
          await loadEventsData();
        }}
      />

      <ConfirmDialog
        open={Boolean(leaveTarget)}
        title="Vuoi annullare la partecipazione?"
        description={
          leaveTarget
            ? `Confermando annullerai la tua partecipazione a "${leaveTarget.title}".`
            : ""
        }
        confirmLabel="Sì, annulla partecipazione"
        cancelLabel="Torna indietro"
        confirmVariant="danger"
        busy={Boolean(busyId)}
        onConfirm={() => void handleConfirmLeave()}
        onCancel={() => setLeaveTarget(null)}
      />
    </SeniorShell>
  );
}
