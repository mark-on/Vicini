"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Footprints,
  Heart,
  HelpCircle,
  Smile,
  Sprout,
  User,
  Users,
} from "lucide-react";
import type { GetProfileResponse } from "@/contracts";
import { CaregiverShell } from "@/components/layout/CaregiverShell";
import { useApp } from "@/components/layout/AppContext";
import {
  CaregiverAccessRevokedCard,
  CaregiverScopeLockedBox,
  NonClinicalDisclaimer,
} from "@/components/caregiver/CaregiverConsentGate";
import {
  Badge,
  Card,
  DemoLabel,
  LoadingCard,
} from "@/components/ui/Primitives";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import {
  CATEGORY_THEMES,
  formatNumberIt,
  getInitials,
  getInterestLabel,
  getNeighborhoodLabel,
  NOVELTY_LABELS_IT,
  PACE_LABELS_IT,
} from "@/lib/format";
import { viciniApi } from "@/lib/api-client";

const DEMO_STEPS = 4582;

export default function CaregiverPersonaPage() {
  const { caregiverConsent, counts } = useApp();
  const [profileData, setProfileData] = useState<GetProfileResponse | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [showFullDetails, setShowFullDetails] = useState(false);

  useEffect(() => {
    viciniApi
      .getProfile()
      .then((res) => setProfileData(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const profile = profileData?.profile;
  const hasSufficientDemoActivity =
    counts.upcomingEventsCount > 0 || counts.connectionsCount > 0;

  return (
    <CaregiverShell>
      <div className="space-y-5">
        <header>
          <h1 className="flex items-center gap-2.5 text-[30px] font-extrabold text-[#0F172A]">
            <User className="h-8 w-8 text-[#1B5E4A]" aria-hidden="true" />
            Persona
          </h1>
          <p className="mt-1 text-[17px] text-[#44403C]">
            Interessi, preferenze sociali e indicatori condivisi con consenso.
          </p>
        </header>

        {!caregiverConsent.caregiverAccessEnabled ? (
          <CaregiverAccessRevokedCard />
        ) : loading ? (
          <LoadingCard />
        ) : (
          <>
            {/* Person Identity Card */}
            <Card tone="white" className="space-y-4">
              <div className="flex items-center gap-4">
                <div
                  aria-hidden="true"
                  className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-[#DDF5D5] bg-[#1B5E4A] text-[26px] font-extrabold text-white"
                >
                  {getInitials(profile?.displayName ?? "Maria Rossi")}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[24px] font-extrabold text-[#0F172A]">
                    {profile?.displayName ?? "Maria Rossi"}
                  </h2>
                  <p className="text-[17px] text-[#44403C]">
                    {profile?.ageRange ?? "70-79"} anni ·{" "}
                    {profile
                      ? getNeighborhoodLabel(profile.neighborhood)
                      : "Porta Venezia"}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowFullDetails((v) => !v)}
                    aria-expanded={showFullDetails}
                    className="mt-2 inline-flex min-h-[44px] items-center rounded-full border border-[#C4B5FD] bg-[#EFEAFE] px-4 py-1 text-[16px] font-bold text-[#2E1065] hover:bg-[#E2D8FC] cursor-pointer"
                  >
                    {showFullDetails
                      ? "Nascondi dettagli"
                      : "Profilo autorizzato"}
                  </button>
                </div>
              </div>

              {showFullDetails && profile ? (
                <div className="rounded-2xl border border-[#E4E0D5] bg-[#FAF9F6] p-4 text-[16px] space-y-1.5 text-[#292524]">
                  <p>
                    <strong>Presentazione:</strong>{" "}
                    {profile.bioIt || "Non indicata"}
                  </p>
                  <p>
                    <strong>Accesso senza barriere richiesto:</strong>{" "}
                    {profile.requiresStepFreeAccess ? "Sì" : "Non obbligatorio"}
                  </p>
                </div>
              ) : null}
            </Card>

            {/* Interessi */}
            <Card tone="white" className="space-y-3">
              <h2 className="flex items-center gap-2 text-[21px] font-extrabold text-[#0F172A]">
                <Sprout className="h-6 w-6 text-[#15803D]" aria-hidden="true" />
                Interessi
              </h2>
              {!caregiverConsent.shareInterestsAndPreferences ? (
                <CaregiverScopeLockedBox label="Interessi personali" />
              ) : (
                <div className="flex flex-wrap gap-2">
                  {(profileData?.explicitInterests ?? []).map((tag) => {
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
              )}
            </Card>

            {/* Preferenze sociali */}
            <Card tone="white" className="space-y-3">
              <h2 className="flex items-center gap-2 text-[21px] font-extrabold text-[#0F172A]">
                <Users className="h-6 w-6 text-[#1D4ED8]" aria-hidden="true" />
                Preferenze sociali
              </h2>
              {!caregiverConsent.shareInterestsAndPreferences ? (
                <CaregiverScopeLockedBox label="Preferenze sociali" />
              ) : (
                <ul className="space-y-2 rounded-2xl bg-[#E6F2FE] p-4 text-[17px] font-bold text-[#1E3A8A]">
                  <li className="flex items-center gap-2">
                    <Check className="h-5 w-5 text-[#15803D]" aria-hidden="true" />
                    {profile
                      ? PACE_LABELS_IT[profile.socialActivityPace]
                      : "Ritmo moderato"}
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-5 w-5 text-[#15803D]" aria-hidden="true" />
                    {profile
                      ? NOVELTY_LABELS_IT[profile.noveltyPreference]
                      : "Mix equilibrato"}
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-5 w-5 text-[#15803D]" aria-hidden="true" />
                    {profile?.discoverable
                      ? "Disponibile a conoscere nuove persone nel quartiere"
                      : "Preferisce attività con le conoscenze attuali"}
                  </li>
                </ul>
              )}
            </Card>

            {/* Attività sociale e movimento (non-clinical, clearly labeled demo) */}
            <Card tone="white" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-[21px] font-extrabold text-[#0F172A]">
                  <Heart className="h-6 w-6 text-[#DC2626]" aria-hidden="true" />
                  Attività sociale e movimento
                </h2>
                <DemoLabel text="Indicatori demo · Non clinici" />
              </div>

              {caregiverConsent.shareSocialActivityIndex ? (
                <div className="rounded-2xl border border-[#DFDBD0] bg-[#FAF9F6] p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[18px] font-extrabold text-[#0F172A]">
                      Indice di socialità (sintetico)
                    </span>
                    {hasSufficientDemoActivity ? (
                      <Badge tone="sage">
                        <Smile className="h-4 w-4" aria-hidden="true" />
                        Alto (demo)
                      </Badge>
                    ) : (
                      <Badge tone="neutral">
                        <HelpCircle className="h-4 w-4" aria-hidden="true" />
                        Dati insufficienti
                      </Badge>
                    )}
                  </div>
                  <div
                    className="h-3.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]"
                    role="progressbar"
                    aria-label="Indice di socialità dimostrativo"
                    aria-valuenow={hasSufficientDemoActivity ? 78 : 0}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] via-[#84CC16] to-[#16A34A]"
                      style={{
                        width: hasSufficientDemoActivity ? "78%" : "10%",
                      }}
                    />
                  </div>
                  <p className="text-[15px] text-[#44403C]">
                    Riepilogo descrittivo di demo basato su attività e connessioni condivise. Non è un indice di benessere psicologico o clinico.
                  </p>
                </div>
              ) : (
                <CaregiverScopeLockedBox label="Indice di socialità" />
              )}

              {caregiverConsent.shareDemoDailySteps ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#F8D7A0] bg-[#FFF4E0] p-4">
                  <div className="flex items-center gap-3">
                    <Footprints
                      className="h-7 w-7 text-[#C2410C]"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-[18px] font-extrabold text-[#0F172A]">
                        Numero di passi oggi
                      </p>
                      <p className="text-[15px] font-semibold text-[#7C2D12]">
                        Dato sintetico dimostrativo
                      </p>
                    </div>
                  </div>
                  <span className="rounded-2xl bg-[#DDF5D5] px-4 py-2 text-[22px] font-extrabold text-[#14532D]">
                    {formatNumberIt(DEMO_STEPS)}
                  </span>
                </div>
              ) : (
                <CaregiverScopeLockedBox label="Numero di passi giornalieri" />
              )}
            </Card>

            <NonClinicalDisclaimer />
          </>
        )}
      </div>
    </CaregiverShell>
  );
}
