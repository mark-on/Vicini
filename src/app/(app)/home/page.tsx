"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  ChevronRight,
  Footprints,
  Heart,
  Mail,
  Users,
} from "lucide-react";
import type {
  DailyQuestionTodayResponse,
  GetProfileResponse,
} from "@/contracts";
import { SeniorShell } from "@/components/layout/SeniorShell";
import { useApp } from "@/components/layout/AppContext";
import { DailyQuestionCard } from "@/components/daily-question/DailyQuestionCard";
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
  getFirstName,
  getInterestLabel,
  getTimeGreetingIt,
} from "@/lib/format";
import { viciniApi, ViciniApiError } from "@/lib/api-client";

const DEMO_DAILY_STEPS = 4582;

export default function SeniorHomePage() {
  const { sessionUser, loadingSession, counts, refreshCounts } = useApp();
  const [dailyQuestion, setDailyQuestion] =
    useState<DailyQuestionTodayResponse | null>(null);
  const [profile, setProfile] = useState<GetProfileResponse | null>(null);
  const [greeting, setGreeting] = useState("Buongiorno");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setGreeting(getTimeGreetingIt());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const loadHomeData = useCallback(async () => {
    if (!sessionUser) return;
    setLoading(true);
    setError(null);
    try {
      const [dqRes, profRes] = await Promise.all([
        viciniApi.getDailyQuestionToday(),
        viciniApi.getProfile(),
      ]);
      setDailyQuestion(dqRes.data);
      setProfile(profRes.data);
      await refreshCounts();
    } catch (err) {
      setError(
        err instanceof ViciniApiError
          ? err.message
          : "Non riusciamo a caricare la tua bacheca in questo momento.",
      );
    } finally {
      setLoading(false);
    }
  }, [sessionUser, refreshCounts]);

  useEffect(() => {
    if (loadingSession || !sessionUser) return;
    const timer = window.setTimeout(() => {
      void loadHomeData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadingSession, sessionUser, loadHomeData]);

  const firstName = sessionUser ? getFirstName(sessionUser.displayName) : "Maria";
  const interests = profile?.explicitInterests ?? [];

  return (
    <SeniorShell>
      <div className="space-y-5">
        {/* Personalized greeting */}
        <section className="pt-1">
          <h1 className="text-[32px] font-extrabold tracking-tight text-[#0F172A] leading-tight">
            {greeting}, {firstName}!
          </h1>
          <svg
            width="160"
            height="10"
            viewBox="0 0 160 10"
            fill="none"
            aria-hidden="true"
            className="mt-1"
          >
            <path
              d="M3 7C46 1.5 112 1.5 157 6.5"
              stroke="#86D972"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          </svg>
        </section>

        {error ? (
          <ErrorBanner message={error} onRetry={() => void loadHomeData()} />
        ) : null}

        {/* Modular Daily Question */}
        {loading || !dailyQuestion ? (
          <LoadingCard label="Caricamento della domanda del giorno..." />
        ) : (
          <DailyQuestionCard
            data={dailyQuestion}
            onUpdated={async () => {
              await loadHomeData();
            }}
          />
        )}

        {/* 2x2 Summary Stat Tiles */}
        <section aria-label="Riepilogo personale" className="grid grid-cols-2 gap-3.5">
          {/* Daily Steps (explicitly labeled synthetic demo data) */}
          <div className="flex flex-col justify-between rounded-3xl border border-[#B5D6FA] bg-[#E6F2FE] p-4">
            <div className="flex items-start justify-between gap-2">
              <Footprints
                className="h-8 w-8 shrink-0 text-[#1D4ED8]"
                aria-hidden="true"
              />
              <DemoLabel text="Demo" className="text-[13px] px-2.5 py-0" />
            </div>
            <div className="mt-3">
              <p className="text-[30px] font-extrabold leading-none text-[#0F172A]">
                {formatNumberIt(DEMO_DAILY_STEPS)}
              </p>
              <p className="mt-1 text-[17px] font-bold text-[#1E3A8A]">
                Passi oggi
              </p>
            </div>
          </div>

          {/* Social Connections Count */}
          <Link
            href="/profilo#conoscenze"
            className="flex flex-col justify-between rounded-3xl border border-[#B6E5C6] bg-[#E6F6EC] p-4 transition-transform hover:scale-[1.01]"
          >
            <Users className="h-8 w-8 text-[#15803D]" aria-hidden="true" />
            <div className="mt-3">
              <p className="text-[30px] font-extrabold leading-none text-[#0F172A]">
                {counts.connectionsCount}
              </p>
              <p className="mt-1 text-[17px] font-bold text-[#14532D]">
                Conoscenze
              </p>
            </div>
          </Link>

          {/* Upcoming Events Count */}
          <Link
            href="/eventi"
            className="flex flex-col justify-between rounded-3xl border border-[#D0C0FA] bg-[#EFEAFE] p-4 transition-transform hover:scale-[1.01]"
          >
            <Calendar className="h-8 w-8 text-[#6D28D9]" aria-hidden="true" />
            <div className="mt-3">
              <p className="text-[30px] font-extrabold leading-none text-[#0F172A]">
                {counts.upcomingEventsCount}
              </p>
              <p className="mt-1 text-[17px] font-bold text-[#3B0764]">
                Attività
              </p>
            </div>
          </Link>

          {/* Pending Invitations Count */}
          <Link
            href="/eventi#inviti"
            className="relative flex flex-col justify-between rounded-3xl border border-[#F9C2BF] bg-[#FEECEB] p-4 transition-transform hover:scale-[1.01]"
          >
            <div className="flex items-start justify-between">
              <Mail className="h-8 w-8 text-[#B91C1C]" aria-hidden="true" />
              {counts.pendingInvitationsCount > 0 ? (
                <span className="inline-flex min-w-[28px] items-center justify-center rounded-full bg-[#B91C1C] px-2 py-0.5 text-[15px] font-extrabold text-white">
                  {counts.pendingInvitationsCount}
                </span>
              ) : null}
            </div>
            <div className="mt-3">
              <p className="text-[30px] font-extrabold leading-none text-[#0F172A]">
                {counts.pendingInvitationsCount}
              </p>
              <p className="mt-1 text-[17px] font-bold text-[#7F1D1D]">
                Inviti
              </p>
            </div>
          </Link>
        </section>

        {/* Personal Interests */}
        <Card tone="white">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-[21px] font-extrabold text-[#0F172A]">
              <Heart className="h-6 w-6 text-[#DC2626]" aria-hidden="true" />
              I tuoi interessi
            </h2>
            <Link
              href="/profilo"
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 py-1.5 text-[16px] font-bold text-[#1B5E4A] hover:bg-[#E6F6EC]"
            >
              Modifica
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </Link>
          </div>

          {interests.length === 0 ? (
            <p className="mt-3 text-[17px] text-[#44403C]">
              Aggiungi i tuoi interessi nel Profilo per ricevere proposte su misura.
            </p>
          ) : (
            <div className="mt-3.5 flex flex-wrap gap-2.5">
              {interests.map((tag) => {
                const theme = CATEGORY_THEMES[tag];
                return (
                  <span
                    key={tag}
                    className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[17px] font-bold ${theme.bg} ${theme.border} ${theme.text}`}
                  >
                    <CategoryIcon tag={tag} className="h-5 w-5" />
                    {getInterestLabel(tag)}
                  </span>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </SeniorShell>
  );
}
