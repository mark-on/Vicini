"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Footprints,
  Heart,
  Users,
} from "lucide-react";
import { CaregiverShell } from "@/components/layout/CaregiverShell";
import { useApp } from "@/components/layout/AppContext";
import {
  CaregiverAccessRevokedCard,
  CaregiverScopeLockedBox,
  NonClinicalDisclaimer,
} from "@/components/caregiver/CaregiverConsentGate";
import { Badge, Card, DemoLabel } from "@/components/ui/Primitives";
import { formatNumberIt, getInitials } from "@/lib/format";
import { viciniApi } from "@/lib/api-client";

const DEMO_STEPS = 4582;

export default function CaregiverHomePage() {
  const { caregiverConsent, counts } = useApp();
  const [personName, setPersonName] = useState("Maria Rossi");
  const [upcomingCount, setUpcomingCount] = useState(counts.upcomingEventsCount);
  const [connectionsCount, setConnectionsCount] = useState(
    counts.connectionsCount,
  );

  const loadAuthorizedOverview = useCallback(async () => {
    try {
      const [profRes, evtRes, connRes] = await Promise.all([
        viciniApi.getProfile(),
        viciniApi.listEvents({ scope: "mine" }),
        viciniApi.listConnections(),
      ]);
      setPersonName(profRes.data.profile.displayName);
      setUpcomingCount(
        evtRes.data.events.filter((e) => Date.parse(e.startsAt) > Date.now())
          .length,
      );
      setConnectionsCount(connRes.data.accepted.length);
    } catch {
      // Fall back to existing counts when unauthenticated
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAuthorizedOverview();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadAuthorizedOverview]);

  const firstName = personName.split(/\s+/)[0] ?? "Maria";

  return (
    <CaregiverShell>
      <div className="space-y-5">
        <header className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="lavender">Familiare · Luca</Badge>
            <DemoLabel text="Vista Caregiver P1 (demo)" />
          </div>
          <h1 className="text-[28px] font-extrabold leading-tight text-[#0F172A]">
            Ciao Luca, ecco le attività condivise da {firstName}.
          </h1>
        </header>

        {!caregiverConsent.caregiverAccessEnabled ? (
          <CaregiverAccessRevokedCard />
        ) : (
          <>
            {/* Person status card */}
            <Card tone="white" className="flex items-center gap-4">
              <div
                aria-hidden="true"
                className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-[#DDF5D5] bg-[#1B5E4A] text-[26px] font-extrabold text-white"
              >
                {getInitials(personName)}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-[24px] font-extrabold text-[#0F172A]">
                  {personName}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <Badge tone="sage">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Attiva oggi (demo)
                  </Badge>
                </div>
              </div>
            </Card>

            {/* 2x2 Summary Grid honoring granular consent */}
            <section
              aria-label="Panoramica attività autorizzate"
              className="grid grid-cols-1 gap-3.5 sm:grid-cols-2"
            >
              {caregiverConsent.shareUpcomingEvents ? (
                <Link
                  href="/caregiver/attivita"
                  className="flex flex-col justify-between rounded-3xl border border-[#B6E5C6] bg-[#E6F6EC] p-5 transition-transform hover:scale-[1.01]"
                >
                  <Calendar className="h-8 w-8 text-[#15803D]" aria-hidden="true" />
                  <div className="mt-3">
                    <p className="text-[32px] font-extrabold leading-none text-[#0F172A]">
                      {upcomingCount}
                    </p>
                    <p className="mt-1 text-[18px] font-bold text-[#14532D]">
                      Attività in programma
                    </p>
                  </div>
                </Link>
              ) : (
                <CaregiverScopeLockedBox label="Attività in programma" />
              )}

              {caregiverConsent.shareConnectionsCount ? (
                <Link
                  href="/caregiver/persona"
                  className="flex flex-col justify-between rounded-3xl border border-[#B5D6FA] bg-[#E6F2FE] p-5 transition-transform hover:scale-[1.01]"
                >
                  <Users className="h-8 w-8 text-[#1D4ED8]" aria-hidden="true" />
                  <div className="mt-3">
                    <p className="text-[32px] font-extrabold leading-none text-[#0F172A]">
                      {connectionsCount}
                    </p>
                    <p className="mt-1 text-[18px] font-bold text-[#1E3A8A]">
                      Conoscenze attive
                    </p>
                  </div>
                </Link>
              ) : (
                <CaregiverScopeLockedBox label="Conoscenze attive" />
              )}

              {caregiverConsent.shareDemoDailySteps ? (
                <div className="flex flex-col justify-between rounded-3xl border border-[#F8D7A0] bg-[#FFF4E0] p-5">
                  <div className="flex items-start justify-between gap-2">
                    <Footprints
                      className="h-8 w-8 text-[#C2410C]"
                      aria-hidden="true"
                    />
                    <DemoLabel text="Dato demo" />
                  </div>
                  <div className="mt-3">
                    <p className="text-[32px] font-extrabold leading-none text-[#0F172A]">
                      {formatNumberIt(DEMO_STEPS)}
                    </p>
                    <p className="mt-1 text-[18px] font-bold text-[#7C2D12]">
                      Passi oggi
                    </p>
                  </div>
                </div>
              ) : (
                <CaregiverScopeLockedBox label="Passi oggi" />
              )}

              {caregiverConsent.shareSocialActivityIndex ? (
                <div className="flex flex-col justify-between rounded-3xl border border-[#D0C0FA] bg-[#EFEAFE] p-5">
                  <div className="flex items-start justify-between gap-2">
                    <Heart className="h-8 w-8 text-[#B91C1C]" aria-hidden="true" />
                    <DemoLabel text="Non clinico" />
                  </div>
                  <div className="mt-3">
                    <p className="text-[22px] font-extrabold leading-snug text-[#0F172A]">
                      Partecipazione regolare
                    </p>
                    <p className="mt-1 text-[16px] font-semibold text-[#3B0764]">
                      Ultimo accesso: oggi, 09:20 (demo)
                    </p>
                  </div>
                </div>
              ) : (
                <CaregiverScopeLockedBox label="Riepilogo presenza" />
              )}
            </section>

            {/* Vedi il riepilogo CTA */}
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

            <NonClinicalDisclaimer />
          </>
        )}
      </div>
    </CaregiverShell>
  );
}
