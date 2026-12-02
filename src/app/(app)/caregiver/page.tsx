"use client";

import React from "react";
import Link from "next/link";
import {
  BarChart3,
  Calendar,
  ChevronRight,
  Footprints,
  MapPin,
  Users,
} from "lucide-react";
import { CaregiverShell } from "@/components/layout/CaregiverShell";
import {
  CaregiverAccessRevokedCard,
  CaregiverServerUnavailableCard,
  NonClinicalDisclaimer,
  ProtectedSectionView,
  RecordedSocialActivityCard,
} from "@/components/caregiver/CaregiverConsentGate";
import { useCaregiverSummary } from "@/components/caregiver/useCaregiverSummary";
import {
  Badge,
  Card,
  DemoLabel,
  ErrorBanner,
  LoadingCard,
} from "@/components/ui/Primitives";
import {
  formatNumberIt,
  getFirstName,
  getInitials,
  getNeighborhoodLabel,
} from "@/lib/format";

export default function CaregiverHomePage() {
  const { state, reload, openSyntheticPreview } = useCaregiverSummary("usr_maria");

  const seniorFirstName =
    state.status === "available" &&
    state.summary.sections.senior_summary.status === "available"
      ? getFirstName(state.summary.sections.senior_summary.data.displayName)
      : null;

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
            <Badge tone="lavender">
              Area Caregiver
              {state.status === "available"
                ? ` · ${state.summary.relationshipLabelIt}`
                : ""}
            </Badge>
            {state.status === "available" && state.isSyntheticPreview ? (
              <DemoLabel text="Dati sintetici dimostrativi (nessun dato reale)" />
            ) : null}
          </div>
          <h1 className="text-[28px] font-extrabold leading-tight text-[#0F172A]">
            {seniorFirstName
              ? `Ciao, ecco gli aggiornamenti autorizzati di ${seniorFirstName}.`
              : "Panoramica Area Caregiver"}
          </h1>
        </header>

        {state.status === "loading" ? (
          <LoadingCard label="Verifica autorizzazioni sul server..." />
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
            {/* Scope 1: senior_summary */}
            <ProtectedSectionView
              label="Riepilogo profilo"
              section={state.summary.sections.senior_summary}
              renderAvailable={(senior) => (
                <Card tone="white" className="flex items-center gap-4">
                  <div
                    aria-hidden="true"
                    className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-[#DDF5D5] bg-[#1B5E4A] text-[26px] font-extrabold text-white"
                  >
                    {getInitials(senior.displayName)}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <h2 className="text-[24px] font-extrabold text-[#0F172A]">
                      {senior.displayName}
                    </h2>
                    <p className="text-[17px] text-[#44403C]">
                      {getNeighborhoodLabel(senior.neighborhood)} ·{" "}
                      {senior.ageRange} anni
                    </p>
                  </div>
                </Card>
              )}
            />

            {/* Server-Authorized Summary Grid */}
            <section
              aria-label="Riepilogo sezioni autorizzate"
              className="grid grid-cols-1 gap-3.5 sm:grid-cols-2"
            >
              {/* Scope 3: upcoming_activities */}
              <ProtectedSectionView
                label="Attività in programma"
                section={state.summary.sections.upcoming_activities}
                renderAvailable={(upcoming) => (
                  <Link
                    href="/caregiver/attivita"
                    className="flex flex-col justify-between rounded-3xl border border-[#B6E5C6] bg-[#E6F6EC] p-5 transition-transform hover:scale-[1.01]"
                  >
                    <Calendar
                      className="h-8 w-8 text-[#15803D]"
                      aria-hidden="true"
                    />
                    <div className="mt-3">
                      <p className="text-[32px] font-extrabold leading-none text-[#0F172A]">
                        {upcoming.totalCount}
                      </p>
                      <p className="mt-1 text-[18px] font-bold text-[#14532D]">
                        Attività in programma
                      </p>
                    </div>
                  </Link>
                )}
              />

              {/* Scope 2: connections_count */}
              <ProtectedSectionView
                label="Numero di conoscenze"
                section={state.summary.sections.connections_count}
                renderAvailable={(conn) => (
                  <Link
                    href="/caregiver/persona"
                    className="flex flex-col justify-between rounded-3xl border border-[#B5D6FA] bg-[#E6F2FE] p-5 transition-transform hover:scale-[1.01]"
                  >
                    <Users
                      className="h-8 w-8 text-[#1D4ED8]"
                      aria-hidden="true"
                    />
                    <div className="mt-3">
                      <p className="text-[32px] font-extrabold leading-none text-[#0F172A]">
                        {conn.acceptedConnectionsCount}
                      </p>
                      <p className="mt-1 text-[18px] font-bold text-[#1E3A8A]">
                        Conoscenze attive
                      </p>
                    </div>
                  </Link>
                )}
              />

              {/* Scope 6: synthetic_steps */}
              <ProtectedSectionView
                label="Passi giornalieri (dato sintetico demo)"
                section={state.summary.sections.synthetic_steps}
                renderAvailable={(steps) => (
                  <div className="flex flex-col justify-between rounded-3xl border border-[#F8D7A0] bg-[#FFF4E0] p-5 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <Footprints
                        className="h-8 w-8 text-[#C2410C]"
                        aria-hidden="true"
                      />
                      <DemoLabel text={steps.sourceMeta.labelIt} />
                    </div>
                    <div>
                      <p className="text-[32px] font-extrabold leading-none text-[#0F172A]">
                        {formatNumberIt(steps.todaySteps)}
                      </p>
                      <p className="mt-1 text-[17px] font-bold text-[#7C2D12]">
                        Passi oggi (media 7 gg:{" "}
                        {formatNumberIt(steps.trailing7DayAverageSteps)})
                      </p>
                      <p className="mt-1 text-[14px] text-[#78350F]">
                        {steps.sourceMeta.disclaimerIt}
                      </p>
                    </div>
                  </div>
                )}
              />

              {/* Scope 8: synthetic_location */}
              <ProtectedSectionView
                label="Zona approssimativa (dato sintetico demo)"
                section={state.summary.sections.synthetic_location}
                renderAvailable={(loc) => (
                  <div className="flex flex-col justify-between rounded-3xl border border-[#B5D6FA] bg-[#E6F2FE] p-5 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <MapPin
                        className="h-7 w-7 text-[#1D4ED8]"
                        aria-hidden="true"
                      />
                      <DemoLabel text={loc.sourceMeta.labelIt} />
                    </div>
                    <div>
                      <p className="text-[19px] font-extrabold leading-snug text-[#0F172A]">
                        {loc.approximateAreaLabelIt}
                      </p>
                      <p className="mt-1 text-[14px] text-[#1E3A8A]">
                        {loc.sourceMeta.disclaimerIt}
                      </p>
                    </div>
                  </div>
                )}
              />

              {/* Scope 7: recorded_activity_index */}
              <div className="sm:col-span-2">
                <ProtectedSectionView
                  label="Indicatore attività sociale registrata"
                  section={state.summary.sections.recorded_activity_index}
                  renderAvailable={(indicator) => (
                    <RecordedSocialActivityCard indicator={indicator} />
                  )}
                />
              </div>
            </section>

            <Link
              href="/caregiver/persona"
              className="flex min-h-[60px] items-center justify-between rounded-2xl border-2 border-[#C4B5FD] bg-[#EFEAFE] px-5 py-3.5 text-[19px] font-extrabold text-[#2E1065] hover:bg-[#E3DAFD]"
            >
              <span className="flex items-center gap-3">
                <BarChart3 className="h-6 w-6" aria-hidden="true" />
                Vedi il riepilogo completo
              </span>
              <ChevronRight className="h-6 w-6" aria-hidden="true" />
            </Link>

            <NonClinicalDisclaimer text={state.summary.nonClinicalDisclaimerIt} />
          </>
        )}
      </div>
    </CaregiverShell>
  );
}
