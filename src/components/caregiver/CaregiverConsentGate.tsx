"use client";

import React from "react";
import Link from "next/link";
import {
  CalendarCheck2,
  HelpCircle,
  Lock,
  ServerOff,
  ShieldAlert,
} from "lucide-react";
import { Badge, Button, Card, DemoLabel } from "@/components/ui/Primitives";
import type {
  ProtectedSection,
  RecordedSocialActivityIndicator,
} from "@/lib/caregiver-types";

export function CaregiverAccessRevokedCard({ message }: { message?: string }) {
  return (
    <Card tone="peach" className="space-y-3 py-7 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white text-[#7C2D12]">
        <Lock className="h-7 w-7" aria-hidden="true" />
      </div>
      <h2 className="text-[22px] font-extrabold text-[#0F172A]">
        Accesso Caregiver revocato o non autorizzato
      </h2>
      <p className="text-[18px] leading-relaxed text-[#292524]">
        {message ??
          "Il server non autorizza la visualizzazione di questi dati. Vicini mostra le informazioni Caregiver solo con consenso attivo verificato lato server."}
      </p>
      <div className="pt-2">
        <Link
          href="/profilo"
          className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border-2 border-[#1B5E4A] bg-white px-5 py-2.5 text-[17px] font-bold text-[#14532D] hover:bg-[#E6F6EC]"
        >
          Torna al Profilo Senior
        </Link>
      </div>
    </Card>
  );
}

export function CaregiverServerUnavailableCard({
  onRetry,
  onOpenSyntheticPreview,
}: {
  onRetry?: () => void;
  onOpenSyntheticPreview?: () => void;
}) {
  return (
    <Card tone="white" className="space-y-4 border-2 border-[#D8D4C9] py-6">
      <div className="flex items-start gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EFEAFE] text-[#3B0764]">
          <ServerOff className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="min-w-0 space-y-1.5">
          <Badge tone="lavender">Autorizzazione lato server richiesta</Badge>
          <h2 className="text-[22px] font-extrabold text-[#0F172A]">
            Servizio Caregiver in attesa di attivazione sul server
          </h2>
          <p className="text-[17px] leading-relaxed text-[#292524]">
            Per proteggere la privacy della persona assistita, l&apos;Area Caregiver non mostra mai dati reali tramite autorizzazioni locali del browser. Finché gli endpoint server <code>/api/caregiver/*</code> non saranno attivi, è possibile visualizzare solo dati sintetici dimostrativi.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
        {onOpenSyntheticPreview ? (
          <Button variant="lavender" onClick={onOpenSyntheticPreview}>
            Apri anteprima sintetica (solo dati fittizi)
          </Button>
        ) : null}
        {onRetry ? (
          <Button variant="primary" onClick={onRetry}>
            Riprova connessione
          </Button>
        ) : null}
        <Link
          href="/home"
          className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border-2 border-[#CFCBC0] bg-white px-5 py-2.5 text-[17px] font-bold text-[#1A1A1A] hover:bg-[#F3F1EA]"
        >
          Torna all&apos;App Senior
        </Link>
      </div>
    </Card>
  );
}

export function ProtectedSectionView<T>({
  label,
  section,
  renderAvailable,
}: {
  label: string;
  section: ProtectedSection<T>;
  renderAvailable: (data: T) => React.ReactNode;
}) {
  if (section.status === "not_shared") {
    return (
      <div
        role="region"
        aria-label={`${label}: non condiviso`}
        className="flex items-start gap-3 rounded-2xl border-2 border-dashed border-[#D6D2C7] bg-[#F8F6F1] p-4 text-[#44403C]"
      >
        <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#78716C]" aria-hidden="true" />
        <div>
          <p className="text-[17px] font-extrabold text-[#292524]">{label}</p>
          <p className="mt-0.5 text-[16px]">
            {section.reasonIt ??
              "Non condiviso: la persona assistita non ha attivato questa autorizzazione."}
          </p>
        </div>
      </div>
    );
  }

  if (section.status === "insufficient_data") {
    return (
      <div
        role="region"
        aria-label={`${label}: dati insufficienti`}
        className="flex items-start gap-3 rounded-2xl border-2 border-[#CBD5E1] bg-[#F8FAFC] p-4 text-[#334155]"
      >
        <HelpCircle
          className="mt-0.5 h-6 w-6 shrink-0 text-[#475569]"
          aria-hidden="true"
        />
        <div>
          <p className="text-[18px] font-extrabold text-[#0F172A]">
            {label}: Dati insufficienti
          </p>
          <p className="mt-0.5 text-[16px] leading-snug">
            {section.reasonIt ??
              "Servono almeno 7 giorni di cronologia registrata su Vicini. L'assenza di registrazioni non indica inattività."}
          </p>
        </div>
      </div>
    );
  }

  return <>{renderAvailable(section.data)}</>;
}

export function RecordedSocialActivityCard({
  indicator,
}: {
  indicator: RecordedSocialActivityIndicator;
}) {
  const isLow = indicator.level === "low_recorded_activity";
  return (
    <div className="rounded-2xl border border-[#DFDBD0] bg-[#FAF9F6] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[18px] font-extrabold text-[#0F172A]">
          <CalendarCheck2 className="h-5 w-5 text-[#1B5E4A]" aria-hidden="true" />
          Indicatore di attività sociale registrata
        </span>
        <Badge tone={isLow ? "peach" : "sage"}>{indicator.labelIt}</Badge>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="rounded-xl border border-[#E4E0D5] bg-white p-3.5">
          <p className="text-[28px] font-extrabold leading-none text-[#0F172A]">
            {indicator.confirmedActivitiesCount}
          </p>
          <p className="mt-1 text-[16px] font-bold text-[#14532D]">
            Attività confermate su Vicini
          </p>
        </div>
        <div className="rounded-xl border border-[#E4E0D5] bg-white p-3.5">
          <p className="text-[28px] font-extrabold leading-none text-[#0F172A]">
            {indicator.referencePeriodDays} giorni
          </p>
          <p className="mt-1 text-[16px] font-bold text-[#1E3A8A]">
            Periodo di riferimento
          </p>
        </div>
      </div>

      <p className="text-[16px] text-[#292524]">
        {indicator.baselineDescriptionIt}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <DemoLabel text="Indicatore non clinico" />
        <span className="text-[15px] text-[#44403C]">
          {indicator.nonClinicalDisclaimerIt}
        </span>
      </div>
    </div>
  );
}

export function NonClinicalDisclaimer({ text }: { text?: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 text-[#334155]">
      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
      <p className="text-[15px] leading-relaxed">
        <strong>Nota informativa:</strong>{" "}
        {text ??
          "i dati mostrati in Area Caregiver descrivono esclusivamente attività sociali autorizzate lato server (con fonti sintetiche esplicitamente indicate dove presenti) e non rappresentano valutazioni mediche o cliniche."}
      </p>
    </div>
  );
}
