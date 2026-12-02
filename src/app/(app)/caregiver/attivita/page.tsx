"use client";

import React, { useState } from "react";
import { Calendar } from "lucide-react";
import { CaregiverShell } from "@/components/layout/CaregiverShell";
import {
  CaregiverAccessRevokedCard,
  CaregiverActivityRow,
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

type CaregiverAttivitaTab = "prossime" | "storico";

export default function CaregiverAttivitaPage() {
  const { state, reload, openSyntheticPreview } = useCaregiverSummary("usr_maria");
  const [tab, setTab] = useState<CaregiverAttivitaTab>("prossime");

  const updatesCount =
    state.status === "available" &&
    state.summary.sections.upcoming_activities.status === "available"
      ? state.summary.sections.upcoming_activities.data.totalCount
      : 0;

  return (
    <CaregiverShell unreadCount={updatesCount}>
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
                section={state.summary.sections.upcoming_activities}
                renderAvailable={(upcoming) =>
                  upcoming.items.length === 0 ? (
                    <EmptyState
                      title="Nessuna attività in programma"
                      description="Quando la persona assistita confermerà una partecipazione, comparirà qui secondo le sue autorizzazioni."
                    />
                  ) : (
                    <div className="space-y-3">
                      {upcoming.items.map((item) => (
                        <CaregiverActivityRow key={item.eventId} item={item} />
                      ))}
                    </div>
                  )
                }
              />
            ) : (
              <ProtectedSectionView
                label="Storico attività"
                section={state.summary.sections.activity_history}
                renderAvailable={(history) =>
                  history.items.length === 0 ? (
                    <EmptyState
                      title="Nessuna attività nello storico"
                      description={`Nessuna attività registrata negli ultimi ${history.windowDays} giorni.`}
                    />
                  ) : (
                    <div className="space-y-3">
                      {history.items.map((item) => (
                        <CaregiverActivityRow key={item.eventId} item={item} />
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
