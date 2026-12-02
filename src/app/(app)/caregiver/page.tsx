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
import { formatNumberIt, getFirstName, getInitials } from "@/lib/format";

export default function CaregiverHomePage() {
  const { state, reload, openSyntheticPreview } = useCaregiverSummary("usr_maria");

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
            <Badge tone="lavender">
              Area Caregiver
              {state.status === "available"
                ? ` · ${state.summary.caregiverDisplayName}`
                : ""}
            </Badge>
            {state.status === "available" && state.isSyntheticPreview ? (
              <DemoLabel text="Dati sintetici dimostrativi (nessun dato reale)" />
            ) : null}
          </div>
          <h1 className="text-[28px] font-extrabold leading-tight text-[#0F172A]">
            {state.status === "available"
              ? `Ciao ${state.summary.caregiverDisplayName}, ecco le attività condivise da ${getFirstName(state.summary.seniorDisplayName)}.`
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
            {/* Person Identity Card */}
            <Card tone="white" className="flex items-center gap-4">
              <div
                aria-hidden="true"
                className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-[#DDF5D5] bg-[#1B5E4A] text-[26px] font-extrabold text-white"
              >
                {getInitials(state.summary.seniorDisplayName)}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <h2 className="text-[24px] font-extrabold text-[#0F172A]">
                  {state.summary.seniorDisplayName}
                </h2>
                <ProtectedSectionView
                  label="Zona indicativa"
                  section={state.summary.syntheticLocation}
                  renderAvailable={(loc) => (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[16px] font-semibold text-[#292524]">
                        <MapPin className="h-4 w-4 text-[#C8470B]" />
                        {loc.approximateAreaLabelIt}
                      </span>
                      <DemoLabel text={loc.sourceLabelIt} />
                    </div>
                  )}
                />
              </div>
            </Card>

            {/* Server-Authorized Summary Grid */}
            <section
              aria-label="Riepilogo sezioni autorizzate"
              className="grid grid-cols-1 gap-3.5 sm:grid-cols-2"
            >
              <ProtectedSectionView
                label="Attività in programma"
                section={state.summary.upcomingEvents}
                renderAvailable={(events) => (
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
                        {events.length}
                      </p>
                      <p className="mt-1 text-[18px] font-bold text-[#14532D]">
                        Attività in programma
                      </p>
                    </div>
                  </Link>
                )}
              />

              <ProtectedSectionView
                label="Conoscenze attive"
                section={state.summary.connectionsCount}
                renderAvailable={(count) => (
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
                        {count}
                      </p>
                      <p className="mt-1 text-[18px] font-bold text-[#1E3A8A]">
                        Conoscenze attive
                      </p>
                    </div>
                  </Link>
                )}
              />

              <ProtectedSectionView
                label="Passi giornalieri"
                section={state.summary.syntheticSteps}
                renderAvailable={(steps) => (
                  <div className="flex flex-col justify-between rounded-3xl border border-[#F8D7A0] bg-[#FFF4E0] p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <Footprints
                        className="h-8 w-8 text-[#C2410C]"
                        aria-hidden="true"
                      />
                      <DemoLabel text="Fonte sintetica" />
                    </div>
                    <div className="mt-3">
                      <p className="text-[32px] font-extrabold leading-none text-[#0F172A]">
                        {formatNumberIt(steps.dailySteps)}
                      </p>
                      <p className="mt-1 text-[17px] font-bold text-[#7C2D12]">
                        Passi oggi
                      </p>
                      <p className="mt-0.5 text-[14px] text-[#78350F]">
                        {steps.sourceLabelIt}
                      </p>
                    </div>
                  </div>
                )}
              />

              <div className="sm:col-span-2">
                <ProtectedSectionView
                  label="Indicatore di attività sociale registrata"
                  section={state.summary.recordedSocialActivity}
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
