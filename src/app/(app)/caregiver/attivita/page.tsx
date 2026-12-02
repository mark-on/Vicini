"use client";

import React, { useState } from "react";
import { Calendar } from "lucide-react";
import { CaregiverShell } from "@/components/layout/CaregiverShell";
import {
  CaregiverAccessRevokedCard,
  CaregiverServerUnavailableCard,
  NonClinicalDisclaimer,
  ProtectedSectionView,
} from "@/components/caregiver/CaregiverConsentGate";
import { useCaregiverSummary } from "@/components/caregiver/useCaregiverSummary";
import {
  Badge,
  DemoLabel,
  EmptyState,
  ErrorBanner,
  LoadingCard,
  SegmentedControl,
} from "@/components/ui/Primitives";
import { EventCard } from "@/components/events/EventCard";

type CaregiverAttivitaTab = "prossime" | "storico";

export default function CaregiverAttivitaPage() {
  const { state, reload, openSyntheticPreview } = useCaregiverSummary("usr_maria");
  const [tab, setTab] = useState<CaregiverAttivitaTab>("prossime");

  const unreadCount =
    state.status === "available" &&
    state.summary.notifications.status === "available"
      ? state.summary.notifications.data.filter((n) => !n.read).length
      : 0;

  return (
    <CaregiverShell unreadCount={unreadCount}>
      <div className="space-y-5">
        <header className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="lavender">Sola lettura</Badge>
            {state.status === "available" && state.isSyntheticPreview ? (
              <DemoLabel text="Dati sintetici dimostrativi" />
            ) : null}
          </div>
          <h1 className="flex items-center gap-2.5 text-[30px] font-extrabold text-[#0F172A]">
            <Calendar className="h-8 w-8 text-[#1B5E4A]" aria-hidden="true" />
            Attività
          </h1>
          <p className="mt-1 text-[17px] text-[#44403C]">
            Vista in sola lettura delle attività condivise con autorizzazione attiva sul server.
          </p>
        </header>

        {state.status === "loading" ? (
          <LoadingCard label="Caricamento attività autorizzate..." />
        ) : state.status === "unauthenticated" || state.status === "revoked" ? (
          <CaregiverAccessRevokedCard message={state.message} />
        ) : state.status === "unavailable" ? (
          <CaregiverServerUnavailableCard
            onRetry={() => void reload()}
            onOpenSyntheticPreview={openSyntheticPreview}
          />
        ) : state.status === "error" ? (
          <ErrorBanner message={state.message} onRetry={() => void reload()} />
        ) : (
          <>
            <SegmentedControl<CaregiverAttivitaTab>
              ariaLabel="Filtra attività autorizzate"
              value={tab}
              onChange={setTab}
              options={[
                { value: "prossime", label: "Prossime" },
                { value: "storico", label: "Storico" },
              ]}
            />

            {tab === "prossime" ? (
              <ProtectedSectionView
                label="Attività in programma"
                section={state.summary.upcomingEvents}
                renderAvailable={(events) =>
                  events.length === 0 ? (
                    <EmptyState
                      title="Nessuna attività in programma"
                      description="Quando la persona assistita confermerà una partecipazione, comparirà qui secondo le sue autorizzazioni."
                    />
                  ) : (
                    <div className="space-y-3">
                      {events.map((evt) => (
                        <EventCard key={evt.id} event={evt} compact />
                      ))}
                    </div>
                  )
                }
              />
            ) : (
              <ProtectedSectionView
                label="Storico attività"
                section={state.summary.pastEvents}
                renderAvailable={(events) =>
                  events.length === 0 ? (
                    <EmptyState
                      title="Nessuna attività nello storico"
                      description="Gli incontri conclusi compariranno in questa sezione."
                    />
                  ) : (
                    <div className="space-y-3">
                      {events.map((evt) => (
                        <EventCard key={evt.id} event={evt} compact />
                      ))}
                    </div>
                  )
                }
              />
            )}

            <NonClinicalDisclaimer text={state.summary.nonClinicalDisclaimerIt} />
          </>
        )}
      </div>
    </CaregiverShell>
  );
}
