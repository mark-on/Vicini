"use client";

import React from "react";
import { Bell, Calendar, Check, Lightbulb, Users } from "lucide-react";
import { CaregiverShell } from "@/components/layout/CaregiverShell";
import { useApp } from "@/components/layout/AppContext";
import {
  CaregiverAccessRevokedCard,
  CaregiverScopeLockedBox,
  NonClinicalDisclaimer,
} from "@/components/caregiver/CaregiverConsentGate";
import {
  Badge,
  Button,
  DemoLabel,
  EmptyState,
} from "@/components/ui/Primitives";
import {
  markAllNotificationsRead,
  markNotificationRead,
  type CaregiverNotificationItem,
} from "@/lib/caregiver-consent";

function getToneClasses(kind: CaregiverNotificationItem["kind"]) {
  if (kind === "activity_joined") {
    return "bg-[#E6F6EC] border-[#B6E5C6] text-[#14532D]";
  }
  if (kind === "new_connection") {
    return "bg-[#E6F2FE] border-[#B5D6FA] text-[#1E3A8A]";
  }
  return "bg-[#FFF4E0] border-[#F8D7A0] text-[#7C2D12]";
}

function NotificationIcon({ kind }: { kind: CaregiverNotificationItem["kind"] }) {
  if (kind === "activity_joined") {
    return <Calendar className="h-7 w-7 text-[#15803D]" aria-hidden="true" />;
  }
  if (kind === "new_connection") {
    return <Users className="h-7 w-7 text-[#1D4ED8]" aria-hidden="true" />;
  }
  return <Lightbulb className="h-7 w-7 text-[#D97706]" aria-hidden="true" />;
}

export default function CaregiverNotifichePage() {
  const { caregiverConsent, caregiverNotifications, caregiverUnreadCount } =
    useApp();

  const visibleNotifications = caregiverNotifications.filter(
    (n) => caregiverConsent[n.requiresScope],
  );

  return (
    <CaregiverShell>
      <div className="space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2.5 text-[30px] font-extrabold text-[#0F172A]">
              <Bell className="h-8 w-8 text-[#1B5E4A]" aria-hidden="true" />
              Notifiche
            </h1>
            <div className="mt-1.5">
              <DemoLabel text="Aggiornamenti demo autorizzati" />
            </div>
          </div>

          {caregiverUnreadCount > 0 ? (
            <Button variant="soft" onClick={() => markAllNotificationsRead()}>
              <Check className="h-5 w-5" aria-hidden="true" />
              Segna tutte lette
            </Button>
          ) : null}
        </header>

        {!caregiverConsent.caregiverAccessEnabled ? (
          <CaregiverAccessRevokedCard />
        ) : !caregiverConsent.shareActivityNotifications ? (
          <CaregiverScopeLockedBox label="Notifiche di attività" />
        ) : visibleNotifications.length === 0 ? (
          <EmptyState
            title="Nessuna notifica visibile"
            description="Maria ha limitato gli ambiti di condivisione o non ci sono ancora nuovi aggiornamenti."
          />
        ) : (
          <div className="space-y-3.5">
            {visibleNotifications.map((notif) => (
              <article
                key={notif.id}
                className={`rounded-3xl border-2 p-5 transition-colors ${getToneClasses(
                  notif.kind,
                )} ${notif.read ? "opacity-90" : "ring-2 ring-[#1B5E4A]"}`}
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
                      {!notif.read ? (
                        <Badge tone="rose">Nuova</Badge>
                      ) : (
                        <Badge tone="neutral">Letta</Badge>
                      )}
                    </div>
                    <p className="text-[18px] text-[#292524]">{notif.bodyIt}</p>
                    <p className="text-[15px] font-semibold text-[#44403C]">
                      {notif.timestampLabelIt}
                    </p>
                    {!notif.read ? (
                      <div className="pt-2">
                        <Button
                          variant="soft"
                          onClick={() => markNotificationRead(notif.id)}
                        >
                          <Check className="h-5 w-5" aria-hidden="true" />
                          Segna come letta
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <NonClinicalDisclaimer />
      </div>
    </CaregiverShell>
  );
}
