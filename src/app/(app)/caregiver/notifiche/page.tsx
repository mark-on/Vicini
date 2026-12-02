"use client";

import React from "react";
import { Bell, Calendar } from "lucide-react";
import { CaregiverShell } from "@/components/layout/CaregiverShell";
import {
  CaregiverAccessRevokedCard,
  CaregiverActivityRow,
  CaregiverServerUnavailableCard,
  NonClinicalDisclaimer,
  ProtectedSectionView,
  RecordedSocialActivityCard,
} from "@/components/caregiver/CaregiverConsentGate";
import { useCaregiverSummary } from "@/components/caregiver/useCaregiverSummary";
import {
  DemoLabel,
  EmptyState,
  ErrorBanner,
  LoadingCard,
} from "@/components/ui/Primitives";

export default function CaregiverNotifichePage() {
  const { state, reload, openSyntheticPreview } = useCaregiverSummary("usr_maria");

  const upcomingCount =
    state.status === "available" &&
    state.summary.sections.upcoming_activities.status === "available"
      ? state.summary.sections.upcoming_activities.data.totalCount
      : 0;

  return (
    <CaregiverShell unreadCount={upcomingCount}>
      <div className="space-y-5">
        <header className="space-y-1.5">
          {state.status === "available" && state.isSyntheticPreview ? (
            <DemoLabel text="Aggiornamenti sintetici dimostrativi" />
          ) : null}
          <h1 className="flex items-center gap-2.5 text-[30px] font-extrabold text-[#0F172A]">
            <Bell className="h-8 w-8 text-[#1B5E4A]" aria-hidden="true" />
            Notifiche
          </h1>
          <p className="mt-1 text-[17px] text-[#44403C]">
            Aggiornamenti autorizzati dal server nel rispetto dei consensi attivi (senza dati di terze persone).
          </p>
        </header>

        {state.status === "loading" ? (
          <LoadingCard label="Caricamento aggiornamenti autorizzati..." />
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
            <ProtectedSectionView
              label="Attività in programma"
              section={state.summary.sections.upcoming_activities}
              renderAvailable={(upcoming) =>
                upcoming.items.length === 0 ? (
                  <EmptyState
                    title="Nessun nuovo appuntamento in programma"
                    description="Quando ci saranno attività condivise compariranno qui."
                  />
                ) : (
                  <section aria-label="Prossime attività condivise" className="space-y-3">
                    <h2 className="flex items-center gap-2 text-[20px] font-extrabold text-[#0F172A]">
                      <Calendar className="h-5 w-5 text-[#15803D]" aria-hidden="true" />
                      Prossime attività condivise
                    </h2>
                    {upcoming.items.map((item) => (
                      <CaregiverActivityRow key={item.eventId} item={item} />
                    ))}
                  </section>
                )
              }
            />

            <ProtectedSectionView
              label="Indicatore attività sociale registrata"
              section={state.summary.sections.recorded_activity_index}
              renderAvailable={(indicator) => (
                <RecordedSocialActivityCard indicator={indicator} />
              )}
            />

            <NonClinicalDisclaimer text={state.summary.nonClinicalDisclaimerIt} />
          </>
        )}
      </div>
    </CaregiverShell>
  );
}
