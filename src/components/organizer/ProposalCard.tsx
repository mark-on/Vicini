"use client";

import React from "react";
import { Calendar, CheckCircle2, MapPin } from "lucide-react";
import type { HydratedProposalDTO } from "@/contracts";
import { Button } from "@/components/ui/Primitives";
import {
  formatEventDateTile,
  formatEventTimeRangeIt,
  getNeighborhoodLabel,
} from "@/lib/format";

interface ProposalCardProps {
  proposal: HydratedProposalDTO;
  confirmed: boolean;
  busy: boolean;
  onRequestConfirm: (proposal: HydratedProposalDTO) => void;
}

/**
 * Compact, readable event proposal card embedded inside Vic assistant messages.
 * Displays strictly essential event information (title, date/time, public venue,
 * short explanation, and explicit confirmation button) with zero debug metadata.
 */
export function ProposalCard({
  proposal,
  confirmed,
  busy,
  onRequestConfirm,
}: ProposalCardProps) {
  const isEvent = proposal.proposalType === "existing_event";
  const title = isEvent ? proposal.event.title : proposal.activityDraft.title;
  const startsAt = isEvent
    ? proposal.event.startsAt
    : proposal.activityDraft.startsAt;
  const endsAt = isEvent ? proposal.event.endsAt : proposal.activityDraft.endsAt;
  const venueText = isEvent
    ? `${proposal.event.venueName} · ${getNeighborhoodLabel(proposal.event.neighborhood)}`
    : `${proposal.activityDraft.venueName} · ${getNeighborhoodLabel(proposal.activityDraft.neighborhood)}`;
  const shortReason = proposal.reasonsIt[0] ?? "";
  const dateTile = formatEventDateTile(startsAt);
  const timeRange = formatEventTimeRangeIt(startsAt, endsAt);

  return (
    <div className="rounded-2xl border border-[#DFDBD0] bg-white p-4 space-y-2.5 shadow-[0_1px_6px_rgba(15,23,42,0.04)]">
      <h3 className="text-[20px] font-extrabold leading-snug text-[#0F172A]">
        {title}
      </h3>

      <div className="space-y-1 text-[17px] text-[#292524]">
        <p className="flex items-center gap-2">
          <Calendar className="h-5 w-5 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
          <span>
            {dateTile.weekday} {dateTile.dayMonth} · {timeRange}
          </span>
        </p>
        <p className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#C8470B]" aria-hidden="true" />
          <span>{venueText}</span>
        </p>
      </div>

      {!isEvent && proposal.activityDraft.suggestedParticipants.length > 0 ? (
        <p className="text-[16px] text-[#44403C]">
          Invito da confermare per:{" "}
          {proposal.activityDraft.suggestedParticipants
            .map((p) => p.displayName)
            .join(", ")}
        </p>
      ) : null}

      {shortReason ? (
        <p className="text-[17px] leading-relaxed text-[#292524]">
          {shortReason}
        </p>
      ) : null}

      <div className="pt-1">
        {confirmed ? (
          <p className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#E6F6EC] px-4 py-2 text-[17px] font-bold text-[#14532D]">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            Confermato
          </p>
        ) : (
          <Button
            variant="primary"
            fullWidth
            disabled={busy}
            onClick={() => onRequestConfirm(proposal)}
          >
            {proposal.requiresConfirmationAction === "join_event"
              ? "Conferma partecipazione"
              : "Conferma e invia inviti"}
          </Button>
        )}
      </div>
    </div>
  );
}
