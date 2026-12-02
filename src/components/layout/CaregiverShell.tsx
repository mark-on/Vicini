"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Bell, Calendar, Home, User } from "lucide-react";
import { ViciniLogo } from "@/components/ui/ViciniBrand";
import { useApp } from "./AppContext";

export function CaregiverShell({
  children,
  unreadCount = 0,
}: {
  children: React.ReactNode;
  unreadCount?: number;
}) {
  const pathname = usePathname();
  const { toast, clearToast } = useApp();

  const navItems = [
    { href: "/caregiver", label: "Home", icon: Home },
    { href: "/caregiver/attivita", label: "Attività", icon: Calendar },
    { href: "/caregiver/persona", label: "Persona", icon: User },
    {
      href: "/caregiver/notifiche",
      label: "Notifiche",
      icon: Bell,
      badge: unreadCount,
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1A1A1A] flex flex-col">
      <a
        href="#caregiver-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[2000] focus:rounded-xl focus:bg-[#1B5E4A] focus:px-4 focus:py-3 focus:text-white focus:font-bold"
      >
        Vai al contenuto principale
      </a>

      <header className="sticky top-0 z-40 border-b border-[#DFDAF6] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-1.5 min-[380px]:gap-2 px-2.5 min-[380px]:px-4 py-2.5 min-[380px]:py-3">
          <Link
            href="/caregiver"
            aria-label="Vicini Area Caregiver"
            className="min-w-0 shrink-1"
          >
            <ViciniLogo compact subtitle="Area Caregiver" />
          </Link>

          <Link
            href="/home"
            className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 min-[380px]:gap-2 rounded-2xl border-2 border-[#1B5E4A] bg-[#E6F6EC] px-2.5 min-[380px]:px-4 py-2 text-[14px] min-[380px]:text-[16px] font-bold text-[#14532D] hover:bg-[#D5EEDF]"
          >
            <ArrowLeft className="h-4 w-4 min-[380px]:h-5 min-[380px]:w-5 shrink-0" aria-hidden="true" />
            <span>App Senior</span>
          </Link>
        </div>
      </header>

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 z-[1100] w-[calc(100%-2rem)] max-w-md -translate-x-1/2"
        >
          <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[#86EFAC] bg-[#F0FDF4] px-4 py-3 text-[17px] font-bold text-[#14532D] shadow-lg">
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={clearToast}
              className="rounded-lg px-2 py-1 text-[16px] underline cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      ) : null}

      <main
        id="caregiver-main"
        className="mx-auto w-full min-w-0 max-w-2xl flex-1 px-3 min-[380px]:px-4 pt-5 pb-28"
      >
        {children}
      </main>

      <nav
        aria-label="Navigazione Area Caregiver"
        className="fixed bottom-0 left-0 right-0 z-50 border-t border-[#E2DED4] bg-white shadow-[0_-4px_20px_rgba(15,23,42,0.08)]"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-4 gap-1 px-1 min-[380px]:px-2 py-2">
          {navItems.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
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
                  <Icon className="h-5 w-5 min-[360px]:h-6 min-[360px]:w-6" aria-hidden="true" />
                  {item.badge && item.badge > 0 ? (
                    <span
                      aria-label={`${item.badge} notifiche non lette`}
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
