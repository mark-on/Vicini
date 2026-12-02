"use client";

import React, { useState } from "react";
import { Bell, Calendar, Check, Lightbulb, Users } from "lucide-react";
import { CaregiverShell } from "@/components/layout/CaregiverShell";
import {
  CaregiverAccessRevokedCard,
  CaregiverServerUnavailableCard,
  NonClinicalDisclaimer,
  ProtectedSectionView,
} from "@/components/caregiver/CaregiverConsentGate";
import { useCaregiverSummary } from "@/components/caregiver/useCaregiverSummary";
import {
  Badge,
  Button,
  DemoLabel,
  EmptyState,
  ErrorBanner,
  LoadingCard,
} from "@/components/ui/Primitives";
import type { CaregiverNotificationDTO } from "@/lib/caregiver-types";
import { formatEventDateTimeIt } from "@/lib/format";

function getToneClasses(kind: CaregiverNotificationDTO["kind"]) {
  if (kind === "activity_joined") {
    return "bg-[#E6F6EC] border-[#B6E5C6] text-[#14532D]";
  }
  if (kind === "new_connection") {
    return "bg-[#E6F2FE] border-[#B5D6FA] text-[#1E3A8A]";
  }
  return "bg-[#FFF4E0] border-[#F8D7A0] text-[#7C2D12]";
}

function NotificationIcon({ kind }: { kind: CaregiverNotificationDTO["kind"] }) {
  if (kind === "activity_joined") {
    return <Calendar className="h-7 w-7 text-[#15803D]" aria-hidden="true" />;
  }
  if (kind === "new_connection") {
    return <Users className="h-7 w-7 text-[#1D4ED8]" aria-hidden="true" />;
  }
  return <Lightbulb className="h-7 w-7 text-[#D97706]" aria-hidden="true" />;
}

export default function CaregiverNotifichePage() {
  const { state, reload, openSyntheticPreview } = useCaregiverSummary("usr_maria");
  const [readIds, setReadIds] = useState<Record<string, boolean>>({});

  const notifications =
    state.status === "available" &&
    state.summary.notifications.status === "available"
      ? state.summary.notifications.data
      : [];

  const unreadCount = notifications.filter(
    (n) => !n.read && !readIds[n.id],
  ).length;

  return (
    <CaregiverShell unreadCount={unreadCount}>
      <div className="space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            {state.status === "available" && state.isSyntheticPreview ? (
              <DemoLabel text="Notifiche sintetiche dimostrative" />
            ) : null}
            <h1 className="flex items-center gap-2.5 text-[30px] font-extrabold text-[#0F172A]">
              <Bell className="h-8 w-8 text-[#1B5E4A]" aria-hidden="true" />
              Notifiche
            </h1>
            <p className="mt-1 text-[17px] text-[#44403C]">
              Aggiornamenti autorizzati dal server nel rispetto dei consensi attivi.
            </p>
          </div>

          {unreadCount > 0 ? (
            <Button
              variant="soft"
              onClick={() => {
                const allRead: Record<string, boolean> = {};
                for (const n of notifications) allRead[n.id] = true;
                setReadIds(allRead);
              }}
            >
              <Check className="h-5 w-5" aria-hidden="true" />
              Segna tutte lette
            </Button>
          ) : null}
        </header>

        {state.status === "loading" ? (
          <LoadingCard label="Caricamento notifiche autorizzate..." />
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
            <ProtectedSectionView
              label="Notifiche di attività"
              section={state.summary.notifications}
              renderAvailable={(items) =>
                items.length === 0 ? (
                  <EmptyState
                    title="Nessuna notifica disponibile"
                    description="Quando ci saranno nuovi aggiornamenti autorizzati compariranno qui."
                  />
                ) : (
                  <div className="space-y-3.5">
                    {items.map((notif) => {
                      const isRead = notif.read || Boolean(readIds[notif.id]);
                      return (
                        <article
                          key={notif.id}
                          className={`rounded-3xl border-2 p-5 transition-colors ${getToneClasses(
                            notif.kind,
                          )} ${isRead ? "opacity-90" : "ring-2 ring-[#1B5E4A]"}`}
                        >
                          <div className="flex items-start gap-3.5">
                            <div className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/80">
                              <NotificationIcon kind={notif.kind} />
                            </div>
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h2 className="text-[20px] font-extrabold text-[#0F172A]">
                                  {notif.titleIt}
                                </h2>
                                <div className="flex items-center gap-2">
                                  {notif.sourceKind === "synthetic_demo" ? (
                                    <DemoLabel text="Fonte sintetica" />
                                  ) : null}
                                  {!isRead ? (
                                    <Badge tone="rose">Nuova</Badge>
                                  ) : (
                                    <Badge tone="neutral">Letta</Badge>
                                  )}
                                </div>
                              </div>
                              <p className="text-[18px] text-[#292524]">
                                {notif.bodyIt}
                              </p>
                              <p className="text-[15px] font-semibold capitalize text-[#44403C]">
                                {formatEventDateTimeIt(notif.createdAt)}
                              </p>
                              {!isRead ? (
                                <div className="pt-2">
                                  <Button
                                    variant="soft"
                                    onClick={() =>
                                      setReadIds((prev) => ({
                                        ...prev,
                                        [notif.id]: true,
                                      }))
                                    }
                                  >
                                    <Check
                                      className="h-5 w-5"
                                      aria-hidden="true"
                                    />
                                    Segna come letta
                                  </Button>
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )
              }
            />

            <NonClinicalDisclaimer text={state.summary.nonClinicalDisclaimerIt} />
          </>
        )}
      </div>
    </CaregiverShell>
  );
}
