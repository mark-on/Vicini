"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calendar,
  Compass,
  HeartHandshake,
  Home,
  User,
  Users,
  X,
} from "lucide-react";
import { ViciniLogo, VicMascot } from "@/components/ui/ViciniBrand";
import { DemoLabel } from "@/components/ui/Primitives";
import { useApp } from "./AppContext";
import { getFirstName, getNeighborhoodLabel } from "@/lib/format";

export function SeniorShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    sessionUser,
    demoPersonas,
    isDemoFallback,
    counts,
    switchPersona,
    toast,
    clearToast,
  } = useApp();
  const [personaModalOpen, setPersonaModalOpen] = useState(false);

  const navItems = [
    { href: "/home", label: "Home", icon: Home },
    { href: "/scopri", label: "Scopri", icon: Compass },
    { href: "/vic", label: "Vic", icon: null, isVic: true },
    {
      href: "/eventi",
      label: "Eventi",
      icon: Calendar,
      badge: counts.pendingInvitationsCount,
    },
    { href: "/profilo", label: "Profilo", icon: User },
  ];

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1A1A1A] flex flex-col">
      {/* Skip to content link for keyboard accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[2000] focus:rounded-xl focus:bg-[#1B5E4A] focus:px-4 focus:py-3 focus:text-white focus:font-bold"
      >
        Vai al contenuto principale
      </a>

      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b border-[#E6E2D8] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-1.5 min-[380px]:gap-2 px-2.5 min-[380px]:px-4 py-2.5 min-[380px]:py-3">
          <Link
            href="/home"
            aria-label="Vicini — Torna alla pagina iniziale"
            className="min-w-0 shrink-0 rounded-xl focus-visible:outline-offset-4"
          >
            <ViciniLogo compact />
          </Link>

          <div className="flex min-w-0 items-center gap-1.5 min-[380px]:gap-2">
            {demoPersonas.length > 0 ? (
              <button
                type="button"
                onClick={() => setPersonaModalOpen(true)}
                aria-label="Cambia persona dimostrativa"
                className="inline-flex min-h-[48px] min-w-0 items-center gap-1 min-[380px]:gap-2 rounded-2xl border border-[#D8D4C9] bg-[#FAF9F6] px-2 min-[380px]:px-3.5 py-2 text-[14px] min-[380px]:text-[16px] font-bold text-[#0F172A] hover:bg-[#EFECE4] cursor-pointer"
              >
                <Users className="h-4 w-4 min-[380px]:h-5 min-[380px]:w-5 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
                <span className="max-w-[56px] min-[360px]:max-w-[78px] min-[400px]:max-w-[110px] truncate">
                  {sessionUser ? getFirstName(sessionUser.displayName) : "Profilo"}
                </span>
              </button>
            ) : null}

            <Link
              href="/caregiver"
              className="inline-flex min-h-[48px] shrink-0 items-center gap-1 min-[380px]:gap-1.5 rounded-2xl border border-[#C7BDF7] bg-[#EFEAFE] px-2.5 min-[380px]:px-3.5 py-2 text-[14px] min-[380px]:text-[16px] font-bold text-[#2E1065] hover:bg-[#E2D8FC]"
            >
              <HeartHandshake className="h-4 w-4 min-[380px]:h-5 min-[380px]:w-5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Area Caregiver</span>
              <span className="sm:hidden">Caregiver</span>
            </Link>
          </div>
        </div>

        {isDemoFallback ? (
          <div className="border-t border-[#F5D68E] bg-[#FFFBEB] px-4 py-1.5 text-center">
            <DemoLabel text="Modalità demo locale (dati sintetici)" />
          </div>
        ) : null}
      </header>

      {/* Live Toast Notification (anchored above bottom nav so it never overlaps the header or H1) */}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 z-[1100] w-[calc(100%-2rem)] max-w-md -translate-x-1/2"
        >
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 shadow-lg text-[17px] font-bold ${
              toast.tone === "error"
                ? "border-[#FCA5A5] bg-[#FEF2F2] text-[#7F1D1D]"
                : toast.tone === "info"
                  ? "border-[#93C5FD] bg-[#EFF6FF] text-[#1E3A8A]"
                  : "border-[#86EFAC] bg-[#F0FDF4] text-[#14532D]"
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={clearToast}
              aria-label="Chiudi avviso"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-black/10 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Main Content */}
      <main
        id="main-content"
        className="mx-auto w-full min-w-0 max-w-2xl flex-1 px-3 min-[380px]:px-4 pt-5 pb-32"
      >
        {children}
      </main>

      {/* Bottom 5-item Navigation with prominent circular orange Vic mascot button */}
      <nav
        aria-label="Navigazione principale Senior"
        className="fixed bottom-0 left-0 right-0 z-50 border-t border-[#E2DED4] bg-white/98 shadow-[0_-4px_20px_rgba(15,23,42,0.08)]"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-5 items-end px-1 min-[380px]:px-2 pt-2 pb-2.5">
          {navItems.map((item) => {
            const active =
              pathname === item.href ||
              (item.href === "/home" && pathname === "/");

            if (item.isVic) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  aria-label="Vic — Assistente personale"
                  className="flex min-w-0 flex-col items-center justify-end -mt-6 min-[360px]:-mt-7 focus-visible:outline-offset-4"
                >
                  <span
                    className={`rounded-full transition-transform ${
                      active ? "scale-105 ring-4 ring-[#FED7AA]" : "hover:scale-105"
                    }`}
                  >
                    <VicMascot size="md" withBadge />
                  </span>
                  <span
                    className={`mt-1 text-[13px] min-[360px]:text-[14px] sm:text-[15px] font-extrabold leading-none ${
                      active ? "text-[#C8470B]" : "text-[#292524]"
                    }`}
                  >
                    Vic
                  </span>
                </Link>
              );
            }

            const IconComponent = item.icon!;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[58px] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-0.5 min-[380px]:px-1 py-1.5 transition-colors ${
                  active
                    ? "bg-[#DDF5D5] text-[#14532D] font-extrabold"
                    : "text-[#292524] hover:bg-[#F3F1EA] font-semibold"
                }`}
              >
                <span className="relative">
                  <IconComponent className="h-5 w-5 min-[360px]:h-6 min-[360px]:w-6" aria-hidden="true" />
                  {item.badge && item.badge > 0 ? (
                    <span
                      aria-label={`${item.badge} inviti in attesa`}
                      className="absolute -top-2 -right-3 inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#B91C1C] px-1 py-0.5 text-[12px] font-extrabold text-white"
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </span>
                <span className="max-w-full truncate text-[12px] min-[360px]:text-[14px] sm:text-[15px] leading-none">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Demo Persona Switcher Modal */}
      {personaModalOpen ? (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="persona-modal-title"
        >
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#DFDBD0] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="persona-modal-title"
                  className="text-[22px] font-extrabold text-[#0F172A]"
                >
                  Cambia persona demo
                </h2>
                <p className="mt-1 text-[16px] text-[#44403C]">
                  Scegli un profilo sintetico per provare inviti, connessioni e preferenze diverse.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPersonaModalOpen(false)}
                aria-label="Chiudi elenco persone"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F3F1EA] hover:bg-[#E7E4DA] cursor-pointer"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3">
              {demoPersonas.map((p) => {
                const isCurrent = sessionUser?.userId === p.userId;
                return (
                  <button
                    key={p.userId}
                    type="button"
                    onClick={async () => {
                      await switchPersona(p.userId);
                      setPersonaModalOpen(false);
                    }}
                    className={`w-full rounded-2xl border-2 p-4 text-left transition-colors cursor-pointer ${
                      isCurrent
                        ? "border-[#1B5E4A] bg-[#E6F6EC]"
                        : "border-[#E4E0D5] bg-white hover:bg-[#FAF9F6]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[19px] font-extrabold text-[#0F172A]">
                        {p.displayName}
                      </span>
                      {isCurrent ? (
                        <span className="rounded-full bg-[#1B5E4A] px-3 py-1 text-[14px] font-bold text-white">
                          Attivo
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-[16px] text-[#44403C]">
                      {p.neighborhood ? getNeighborhoodLabel(p.neighborhood) : ""}
                      {p.ageRange ? ` · ${p.ageRange} anni` : ""}
                    </p>
                    <p className="mt-1 text-[16px] text-[#292524]">
                      {p.shortRoleNoteIt}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
