"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calendar,
  Compass,
  HeartHandshake,
  Home,
  User,
  X,
} from "lucide-react";
import { ViciniLogo, VicMascot } from "@/components/ui/ViciniBrand";
import { DemoLabel } from "@/components/ui/Primitives";
import { useApp } from "./AppContext";

interface SeniorShellProps {
  children: React.ReactNode;
  /**
   * Locks the shell to 100dvh with an internally scrollable content column so
   * chat layouts (e.g. /vic) keep their composer above the bottom nav without
   * ever overlapping conversation content or leaking text behind the nav bar.
   */
  fullHeight?: boolean;
}

export function SeniorShell({
  children,
  fullHeight = false,
}: SeniorShellProps) {
  const pathname = usePathname();
  const { isDemoFallback, counts, toast, clearToast } = useApp();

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
    <div
      className={
        fullHeight
          ? "flex h-[100dvh] flex-col overflow-hidden bg-[#FAF9F6] text-[#1A1A1A]"
          : "flex min-h-screen flex-col bg-[#FAF9F6] text-[#1A1A1A]"
      }
    >
      {/* Skip to content link for keyboard accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[2000] focus:rounded-xl focus:bg-[#1B5E4A] focus:px-4 focus:py-3 focus:text-white focus:font-bold"
      >
        Vai al contenuto principale
      </a>

      {/* Clean Top Header — zero cramped or truncating controls */}
      <header className="sticky top-0 z-40 shrink-0 border-b border-[#E6E2D8] bg-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-3 min-[380px]:px-4 py-2.5 min-[380px]:py-3">
          <Link
            href="/home"
            aria-label="Vicini — Torna alla pagina iniziale"
            className="min-w-0 shrink-0 rounded-xl focus-visible:outline-offset-4"
          >
            <ViciniLogo compact />
          </Link>

          <Link
            href="/caregiver"
            className="inline-flex min-h-[44px] min-[380px]:min-h-[48px] shrink-0 items-center gap-1.5 rounded-2xl border border-[#C7BDF7] bg-[#EFEAFE] px-3 min-[380px]:px-3.5 py-2 text-[15px] min-[380px]:text-[16px] font-bold text-[#2E1065] hover:bg-[#E2D8FC]"
          >
            <HeartHandshake
              className="h-4 w-4 min-[380px]:h-5 min-[380px]:w-5 shrink-0"
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Area Caregiver</span>
            <span className="sm:hidden">Caregiver</span>
          </Link>
        </div>

        {isDemoFallback ? (
          <div className="border-t border-[#F5D68E] bg-[#FFFBEB] px-3 py-1 text-center">
            <DemoLabel text="Modalità demo locale (dati sintetici)" />
          </div>
        ) : null}
      </header>

      {/* Live Toast Notification (anchored cleanly above bottom nav) */}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-28 left-1/2 z-[1100] w-[calc(100%-2rem)] max-w-md -translate-x-1/2"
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
        className={
          fullHeight
            ? "mx-auto flex w-full min-w-0 max-w-2xl flex-1 min-h-0 flex-col overflow-hidden px-3 min-[380px]:px-4 pt-3 pb-[108px]"
            : "mx-auto w-full min-w-0 max-w-2xl flex-1 px-3 min-[380px]:px-4 pt-5 pb-32"
        }
      >
        {children}
      </main>

      {/* Opaque Bottom 5-item Navigation with prominent circular orange Vic mascot button */}
      <nav
        aria-label="Navigazione principale Senior"
        className="fixed bottom-0 left-0 right-0 z-50 border-t border-[#E2DED4] bg-white shadow-[0_-4px_20px_rgba(15,23,42,0.08)]"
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
                  <IconComponent
                    className="h-5 w-5 min-[360px]:h-6 min-[360px]:w-6"
                    aria-hidden="true"
                  />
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
    </div>
  );
}
