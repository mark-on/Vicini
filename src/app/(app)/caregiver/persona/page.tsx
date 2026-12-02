"use client";

import React from "react";
import {
  Check,
  Footprints,
  MapPin,
  Sprout,
  User,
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
  Card,
  DemoLabel,
  ErrorBanner,
  LoadingCard,
} from "@/components/ui/Primitives";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import {
  CATEGORY_THEMES,
  formatNumberIt,
  getInitials,
  getInterestLabel,
  NOVELTY_LABELS_IT,
  PACE_LABELS_IT,
} from "@/lib/format";

export default function CaregiverPersonaPage() {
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
          {state.status === "available" && state.isSyntheticPreview ? (
            <DemoLabel text="Dati sintetici dimostrativi" />
          ) : null}
          <h1 className="flex items-center gap-2.5 text-[30px] font-extrabold text-[#0F172A]">
            <User className="h-8 w-8 text-[#1B5E4A]" aria-hidden="true" />
            Persona
          </h1>
          <p className="mt-1 text-[17px] text-[#44403C]">
            Interessi, preferenze sociali e indicatore di attività registrata autorizzati dal server.
          </p>
        </header>

        {state.status === "loading" ? (
          <LoadingCard label="Caricamento profilo autorizzato..." />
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
                <p className="text-[17px] text-[#44403C]">
                  Fascia d&apos;età: {state.summary.seniorAgeRange} anni
                </p>
              </div>
            </Card>

            {/* Interessi e Preferenze sociali */}
            <Card tone="white" className="space-y-4">
              <h2 className="flex items-center gap-2 text-[21px] font-extrabold text-[#0F172A]">
                <Sprout className="h-6 w-6 text-[#15803D]" aria-hidden="true" />
                Interessi e preferenze sociali
              </h2>

              <ProtectedSectionView
                label="Interessi e preferenze sociali"
                section={state.summary.interestsAndPreferences}
                renderAvailable={(prefs) => (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      {prefs.interests.map((tag) => {
                        const theme = CATEGORY_THEMES[tag];
                        return (
                          <span
                            key={tag}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[16px] font-bold ${theme.bg} ${theme.border} ${theme.text}`}
                          >
                            <CategoryIcon tag={tag} className="h-5 w-5" />
                            {getInterestLabel(tag)}
                          </span>
                        );
                      })}
                    </div>

                    <ul className="space-y-2 rounded-2xl bg-[#E6F2FE] p-4 text-[17px] font-bold text-[#1E3A8A]">
                      <li className="flex items-center gap-2">
                        <Check
                          className="h-5 w-5 text-[#15803D]"
                          aria-hidden="true"
                        />
                        {PACE_LABELS_IT[prefs.socialActivityPace]}
                      </li>
                      <li className="flex items-center gap-2">
                        <Check
                          className="h-5 w-5 text-[#15803D]"
                          aria-hidden="true"
                        />
                        {NOVELTY_LABELS_IT[prefs.noveltyPreference]}
                      </li>
                      <li className="flex items-center gap-2">
                        <Check
                          className="h-5 w-5 text-[#15803D]"
                          aria-hidden="true"
                        />
                        {prefs.requiresStepFreeAccess
                          ? "Preferisce luoghi senza barriere architettoniche"
                          : "Nessun vincolo di barriere indicato"}
                      </li>
                    </ul>
                  </div>
                )}
              />
            </Card>

            {/* Indicatore di attività sociale registrata (28 giorni, NO 0-100 score) */}
            <Card tone="white" className="space-y-4">
              <h2 className="flex items-center gap-2 text-[21px] font-extrabold text-[#0F172A]">
                <Users className="h-6 w-6 text-[#1D4ED8]" aria-hidden="true" />
                Attività sociale registrata
              </h2>

              <ProtectedSectionView
                label="Indicatore di attività sociale registrata"
                section={state.summary.recordedSocialActivity}
                renderAvailable={(indicator) => (
                  <RecordedSocialActivityCard indicator={indicator} />
                )}
              />

              <ProtectedSectionView
                label="Passi giornalieri (fonte sintetica)"
                section={state.summary.syntheticSteps}
                renderAvailable={(steps) => (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F8D7A0] bg-[#FFF4E0] p-4">
                    <div className="flex items-center gap-3">
                      <Footprints
                        className="h-7 w-7 text-[#C2410C]"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-[18px] font-extrabold text-[#0F172A]">
                          Passi giornalieri
                        </p>
                        <DemoLabel text={steps.sourceLabelIt} />
                      </div>
                    </div>
                    <span className="rounded-2xl bg-[#DDF5D5] px-4 py-2 text-[22px] font-extrabold text-[#14532D]">
                      {formatNumberIt(steps.dailySteps)}
                    </span>
                  </div>
                )}
              />

              <ProtectedSectionView
                label="Zona indicativa (fonte sintetica)"
                section={state.summary.syntheticLocation}
                renderAvailable={(loc) => (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#B5D6FA] bg-[#E6F2FE] p-4">
                    <div className="flex items-center gap-3">
                      <MapPin
                        className="h-6 w-6 text-[#1D4ED8]"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-[18px] font-extrabold text-[#0F172A]">
                          {loc.approximateAreaLabelIt}
                        </p>
                        <DemoLabel text={loc.sourceLabelIt} />
                      </div>
                    </div>
                  </div>
                )}
              />
            </Card>

            <NonClinicalDisclaimer text={state.summary.nonClinicalDisclaimerIt} />
          </>
        )}
      </div>
    </CaregiverShell>
  );
}
