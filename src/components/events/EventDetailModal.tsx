"use client";

import React, { useEffect, useState } from "react";
import { Calendar, CheckCircle2, MapPin, ShieldCheck, Users, X } from "lucide-react";
import type { EventDetailDTO } from "@/contracts";
import { Badge, Button, ErrorBanner, LoadingCard } from "@/components/ui/Primitives";
import { viciniApi, ViciniApiError } from "@/lib/api-client";
import {
  formatEventDateTimeIt,
  formatEventTimeRangeIt,
  getAccessibilityLabel,
  getInterestLabel,
  getNeighborhoodLabel,
} from "@/lib/format";

interface EventDetailModalProps {
  eventId: string | null;
  onClose: () => void;
  onJoin?: (event: EventDetailDTO) => void | Promise<void>;
  onLeave?: (event: EventDetailDTO) => void | Promise<void>;
}

export function EventDetailModal({
  eventId,
  onClose,
  onJoin,
  onLeave,
}: EventDetailModalProps) {
  const [rawDetail, setRawDetail] = useState<EventDetailDTO | null>(null);
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setNowMs(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;
    viciniApi
      .getEventDetail(eventId)
      .then((res) => {
        if (!cancelled) {
          setRawDetail(res.data.event);
          setError(null);
          setLoadedEventId(eventId);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setRawDetail(null);
          setError(
            err instanceof ViciniApiError
              ? err.message
              : "Impossibile caricare i dettagli dell'evento.",
          );
          setLoadedEventId(eventId);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  useEffect(() => {
    if (!eventId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [eventId, onClose]);

  if (!eventId) return null;

  const loading = loadedEventId !== eventId;
  const detail = loadedEventId === eventId ? rawDetail : null;
  const isPast =
    detail && nowMs !== null ? Date.parse(detail.startsAt) <= nowMs : false;

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-detail-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-[#DFDBD0] bg-white p-6 shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <Badge tone="sage">
              {detail ? getInterestLabel(detail.categoryTag) : "Dettagli evento"}
            </Badge>
            <h2
              id="event-detail-title"
              className="mt-2 text-[24px] font-extrabold leading-tight text-[#0F172A]"
            >
              {detail?.title ?? "Caricamento..."}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi dettagli evento"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F3F1EA] text-[#0F172A] hover:bg-[#E7E4DA] cursor-pointer"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {loading ? <LoadingCard /> : null}
          {error ? <ErrorBanner message={error} /> : null}

          {detail ? (
            <>
              <p className="text-[18px] leading-relaxed text-[#292524]">
                {detail.description}
              </p>

              <div className="space-y-2.5 rounded-2xl border border-[#E4E0D5] bg-[#FAF9F6] p-4 text-[17px]">
                <div className="flex items-start gap-2.5">
                  <Calendar className="mt-1 h-5 w-5 shrink-0 text-[#1B5E4A]" />
                  <div>
                    <p className="font-bold text-[#0F172A] capitalize">
                      {formatEventDateTimeIt(detail.startsAt)}
                    </p>
                    <p className="text-[#44403C]">
                      Orario: {formatEventTimeRangeIt(detail.startsAt, detail.endsAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-1 h-5 w-5 shrink-0 text-[#C8470B]" />
                  <div>
                    <p className="font-bold text-[#0F172A]">{detail.venueName}</p>
                    <p className="text-[#44403C]">
                      {detail.locationLabel} · {getNeighborhoodLabel(detail.neighborhood)}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Users className="mt-1 h-5 w-5 shrink-0 text-[#1D4ED8]" />
                  <div>
                    <p className="font-bold text-[#0F172A]">
                      Organizzato da {detail.organizerDisplayName}
                    </p>
                    <p className="text-[#44403C]">
                      {detail.participantCount} iscritti · {detail.spotsRemaining} posti disponibili
                    </p>
                  </div>
                </div>
              </div>

              {detail.accessibilityTags.length > 0 ? (
                <div>
                  <h3 className="flex items-center gap-2 text-[18px] font-extrabold text-[#0F172A]">
                    <ShieldCheck className="h-5 w-5 text-[#1B5E4A]" />
                    Accessibilità e comfort
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {detail.accessibilityTags.map((tag) => (
                      <Badge key={tag} tone="sky">
                        {getAccessibilityLabel(tag)}
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : null}

              <div>
                <h3 className="text-[18px] font-extrabold text-[#0F172A]">
                  Partecipanti visibili
                </h3>
                {detail.visibleParticipants.length > 0 ? (
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {detail.visibleParticipants.map((p) => (
                      <li
                        key={p.userId}
                        className="rounded-full border border-[#D8D4C9] bg-white px-3.5 py-1.5 text-[16px] font-semibold text-[#1A1A1A]"
                      >
                        {p.displayName}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-[16px] text-[#44403C]">
                    I partecipanti hanno scelto di non mostrare il proprio nome negli elenchi.
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                {!isPast &&
                detail.viewerStatus === "none" &&
                detail.spotsRemaining > 0 &&
                onJoin ? (
                  <Button
                    variant="primary"
                    fullWidth
                    onClick={async () => {
                      await onJoin(detail);
                      onClose();
                    }}
                  >
                    <CheckCircle2 className="h-5 w-5" />
                    Partecipa all&apos;evento
                  </Button>
                ) : null}

                {!isPast && detail.viewerStatus === "joined" && onLeave ? (
                  <Button
                    variant="soft"
                    fullWidth
                    onClick={async () => {
                      await onLeave(detail);
                      onClose();
                    }}
                  >
                    Annulla partecipazione
                  </Button>
                ) : null}

                <Button variant="soft" fullWidth onClick={onClose}>
                  Chiudi
                </Button>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
