"use client";

import React from "react";
import {
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  MapPin,
  Users,
} from "lucide-react";
import type { EventSummaryDTO } from "@/contracts";
import { Badge, Button, Card } from "@/components/ui/Primitives";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import {
  CATEGORY_THEMES,
  formatEventDateTile,
  formatEventTimeRangeIt,
  getAccessibilityLabel,
  getInterestLabel,
  getNeighborhoodLabel,
} from "@/lib/format";

interface EventCardProps {
  event: EventSummaryDTO;
  compact?: boolean;
  discover?: boolean;
  highlightBadge?: string;
  busy?: boolean;
  onInspect?: (event: EventSummaryDTO) => void;
  onJoin?: (event: EventSummaryDTO) => void;
  onLeave?: (event: EventSummaryDTO) => void;
}

export function EventCard({
  event,
  compact = false,
  discover = false,
  highlightBadge,
  busy = false,
  onInspect,
  onJoin,
  onLeave,
}: EventCardProps) {
  const [nowMs, setNowMs] = React.useState<number | null>(null);
  React.useEffect(() => {
    const timer = window.setTimeout(() => setNowMs(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, []);
  const dateTile = formatEventDateTile(event.startsAt);
  const timeRange = formatEventTimeRangeIt(event.startsAt, event.endsAt);
  const theme = CATEGORY_THEMES[event.categoryTag];
  const isPast = nowMs !== null ? Date.parse(event.startsAt) <= nowMs : false;

  if (discover) {
    return (
      <article className="rounded-3xl border border-[#E2DED4] bg-white p-4 sm:p-5 shadow-[0_2px_8px_rgba(15,23,42,0.04)] space-y-3">
        <div className="space-y-1.5">
          <h2 className="text-[21px] font-extrabold leading-snug text-[#0F172A]">
            {event.title}
          </h2>
          <p className="flex items-center gap-2 text-[17px] font-semibold text-[#1A1A1A]">
            <Calendar className="h-5 w-5 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
            <span>
              {dateTile.weekday} {dateTile.dayMonth} · {timeRange}
            </span>
          </p>
          <p className="flex items-start gap-2 text-[17px] text-[#44403C]">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#C8470B]" aria-hidden="true" />
            <span>
              {event.venueName} · {getNeighborhoodLabel(event.neighborhood)}
            </span>
          </p>
        </div>

        {event.accessibilityTags.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {event.accessibilityTags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-[#F3F1EA] px-3 py-1 text-[15px] font-semibold text-[#292524]"
              >
                {getAccessibilityLabel(tag)}
              </span>
            ))}
          </div>
        ) : null}

        {onInspect ? (
          <div className="pt-0.5">
            <Button
              variant="primary"
              fullWidth
              onClick={() => onInspect(event)}
            >
              Scopri di più
            </Button>
          </div>
        ) : null}
      </article>
    );
  }

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-3.5 rounded-3xl border border-[#E6E2D7] bg-white p-4 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
        <div
          className={`flex h-[68px] w-[70px] shrink-0 flex-col items-center justify-center rounded-2xl border ${theme.bg} ${theme.border} ${theme.text}`}
          aria-hidden="true"
        >
          <span className="text-[14px] font-bold uppercase tracking-wide">
            {dateTile.weekday}
          </span>
          <span className="text-[18px] font-extrabold leading-tight">
            {dateTile.dayMonth}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {event.viewerStatus === "organizer" ? (
              <Badge tone="lavender">Organizzato da te</Badge>
            ) : event.viewerStatus === "joined" ? (
              <Badge tone="sage">Partecipi</Badge>
            ) : null}
          </div>
          <h3 className="mt-1 text-[19px] font-extrabold leading-snug text-[#0F172A]">
            {event.title}
          </h3>
          <p className="mt-0.5 text-[16px] text-[#44403C]">
            {timeRange} · {event.venueName}
          </p>
        </div>

        {onInspect ? (
          <button
            type="button"
            onClick={() => onInspect(event)}
            aria-label={`Apri dettagli di ${event.title}`}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F3F1EA] text-[#0F172A] hover:bg-[#E5E2D8] cursor-pointer"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        ) : null}
        {!isPast && event.viewerStatus === "joined" && onLeave ? (
          <Button variant="soft" disabled={busy} onClick={() => onLeave(event)}>
            Annulla partecipazione
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <Card tone="white" className="flex flex-col gap-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border ${theme.bg} ${theme.border} ${theme.text}`}
          >
            <CategoryIcon tag={event.categoryTag} className="h-7 w-7" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-3 py-0.5 text-[15px] font-bold ${theme.bg} ${theme.border} ${theme.text}`}
              >
                {getInterestLabel(event.categoryTag)}
              </span>
              {highlightBadge ? (
                <Badge tone="peach">{highlightBadge}</Badge>
              ) : null}
              {event.viewerStatus === "organizer" ? (
                <Badge tone="lavender">Organizzatore</Badge>
              ) : event.viewerStatus === "joined" ? (
                <Badge tone="sage">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Iscritto
                </Badge>
              ) : null}
            </div>
            <h3 className="mt-1.5 text-[21px] font-extrabold leading-snug text-[#0F172A]">
              {event.title}
            </h3>
          </div>
        </div>
      </div>

      <div className="grid gap-2 text-[17px] text-[#292524]">
        <div className="flex items-center gap-2.5">
          <Calendar className="h-5 w-5 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
          <span>
            <strong>
              {dateTile.weekday} {dateTile.dayMonth}
            </strong>{" "}
            · {timeRange}
          </span>
        </div>
        <div className="flex items-start gap-2.5">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#C8470B]" aria-hidden="true" />
          <span>
            {event.locationLabel} ({getNeighborhoodLabel(event.neighborhood)})
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <Users className="h-5 w-5 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
          <span>
            {event.spotsRemaining > 0
              ? `${event.spotsRemaining} posti disponibili su ${event.maxParticipants}`
              : "Evento al completo"}
          </span>
        </div>
      </div>

      {event.accessibilityTags.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {event.accessibilityTags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-[#F3F1EA] px-3 py-1 text-[15px] font-semibold text-[#292524]"
            >
              {getAccessibilityLabel(tag)}
            </span>
          ))}
        </div>
      ) : null}

      <div className="mt-1 flex flex-wrap gap-2.5">
        {!isPast && event.viewerStatus === "none" && event.spotsRemaining > 0 && onJoin ? (
          <Button
            variant="primary"
            disabled={busy}
            onClick={() => onJoin(event)}
          >
            Partecipa
          </Button>
        ) : null}

        {!isPast && event.viewerStatus === "joined" && onLeave ? (
          <Button
            variant="soft"
            disabled={busy}
            onClick={() => onLeave(event)}
          >
            Annulla partecipazione
          </Button>
        ) : null}

        {isPast ? (
          <span className="inline-flex items-center gap-1.5 text-[16px] font-semibold text-[#57534E]">
            <Clock className="h-5 w-5" aria-hidden="true" />
            Evento già concluso
          </span>
        ) : null}

        {onInspect ? (
          <Button variant="ghost" onClick={() => onInspect(event)}>
            Vedi dettagli
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
