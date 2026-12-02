"use client";

import React from "react";
import Link from "next/link";
import { Lock, ShieldAlert } from "lucide-react";
import { Card } from "@/components/ui/Primitives";

export function CaregiverAccessRevokedCard() {
  return (
    <Card tone="peach" className="space-y-3 py-7 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white text-[#7C2D12]">
        <Lock className="h-7 w-7" aria-hidden="true" />
      </div>
      <h2 className="text-[22px] font-extrabold text-[#0F172A]">
        Condivisione disattivata da Maria
      </h2>
      <p className="text-[18px] leading-relaxed text-[#292524]">
        Maria ha scelto di sospendere l&apos;accesso all&apos;Area Caregiver dalle sue impostazioni di privacy. Vicini rispetta sempre le sue scelte di autonomia.
      </p>
      <div className="pt-2">
        <Link
          href="/profilo"
          className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border-2 border-[#1B5E4A] bg-white px-5 py-2.5 text-[17px] font-bold text-[#14532D] hover:bg-[#E6F6EC]"
        >
          Gestisci consensi dal Profilo Senior
        </Link>
      </div>
    </Card>
  );
}

export function CaregiverScopeLockedBox({ label }: { label: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border-2 border-dashed border-[#D6D2C7] bg-[#F8F6F1] p-4 text-[#44403C]">
      <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#78716C]" aria-hidden="true" />
      <div>
        <p className="text-[17px] font-bold text-[#292524]">{label}</p>
        <p className="mt-0.5 text-[16px]">
          Condivisione non autorizzata al momento da Maria.
        </p>
      </div>
    </div>
  );
}

export function NonClinicalDisclaimer() {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 text-[#334155]">
      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
      <p className="text-[15px] leading-relaxed">
        <strong>Nota informativa:</strong> i dati mostrati in Area Caregiver descrivono esclusivamente attività sociali autorizzate (con indicatori sintetici dimostrativi dove segnalato) e <strong>non</strong> rappresentano valutazioni mediche o cliniche.
      </p>
    </div>
  );
}
