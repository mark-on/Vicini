"use client";

import React from "react";
import {
  Calendar,
  CheckCircle2,
  MapPin,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";
import type { HydratedProposalDTO } from "@/contracts";
import { Badge, Button, Card } from "@/components/ui/Primitives";
import {
  formatEventDateTile,
  formatEventTimeRangeIt,
  getAccessibilityLabel,
  getInterestLabel,
  getNeighborhoodLabel,
} from "@/lib/format";

interface ProposalCardProps {
  proposal: HydratedProposalDTO;
  confirmed: boolean;
  busy: boolean;
  onRequestConfirm: (proposal: HydratedProposalDTO) => void;
}

export function ProposalCard({
  proposal,
  confirmed,
  busy,
  onRequestConfirm,
}: ProposalCardProps) {
  const noveltyBadge =
    proposal.noveltyBucket === "stretch"
      ? "Piccola novità per te"
      : "In linea con i tuoi interessi";

  return (
    <Card tone="white" className="space-y-4 border-2 border-[#E2DED4]">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={proposal.noveltyBucket === "stretch" ? "peach" : "sage"}>
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {noveltyBadge}
        </Badge>
        {confirmed ? (
          <Badge tone="sage">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Confermato
          </Badge>
        ) : null}
      </div>

      {proposal.proposalType === "existing_event" ? (
        <div className="space-y-2">
          <h3 className="text-[22px] font-extrabold text-[#0F172A]">
            {proposal.event.title}
          </h3>
          <p className="text-[17px] text-[#292524]">
            <Calendar className="mr-1.5 inline h-5 w-5 text-[#1B5E4A]" />
            <strong>
              {formatEventDateTile(proposal.event.startsAt).weekday}{" "}
              {formatEventDateTile(proposal.event.startsAt).dayMonth}
            </strong>{" "}
            · {formatEventTimeRangeIt(proposal.event.startsAt, proposal.event.endsAt)}
          </p>
          <p className="text-[17px] text-[#292524]">
            <MapPin className="mr-1.5 inline h-5 w-5 text-[#C8470B]" />
            {proposal.event.locationLabel} ({getNeighborhoodLabel(proposal.event.neighborhood)})
          </p>
          <p className="text-[17px] font-semibold text-[#14532D]">
            {proposal.event.spotsRemaining} posti disponibili su{" "}
            {proposal.event.maxParticipants}
          </p>
        </div>
      ) : null}

      {proposal.proposalType === "discoverable_person" ? (
        <div className="space-y-2">
          <h3 className="text-[22px] font-extrabold text-[#0F172A]">
            {proposal.person.displayName}
          </h3>
          <p className="text-[17px] text-[#44403C]">
            {getNeighborhoodLabel(proposal.person.neighborhood)} ·{" "}
            {proposal.person.ageRange} anni
          </p>
          {proposal.person.bioIt ? (
            <p className="text-[17px] text-[#292524]">{proposal.person.bioIt}</p>
          ) : null}
          {proposal.person.sharedInterests.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {proposal.person.sharedInterests.map((tag) => (
                <Badge key={tag} tone="sky">
                  {getInterestLabel(tag)}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {proposal.proposalType === "neighbor_activity_draft" ? (
        <div className="space-y-2.5">
          <Badge tone="lavender">Bozza di attività con i tuoi vicini</Badge>
          <h3 className="text-[22px] font-extrabold text-[#0F172A]">
            {proposal.activityDraft.title}
          </h3>
          <p className="text-[17px] text-[#292524]">
            {proposal.activityDraft.description}
          </p>
          <p className="text-[17px] text-[#292524]">
            <Calendar className="mr-1.5 inline h-5 w-5 text-[#1B5E4A]" />
            <strong>
              {formatEventDateTile(proposal.activityDraft.startsAt).weekday}{" "}
              {formatEventDateTile(proposal.activityDraft.startsAt).dayMonth}
            </strong>{" "}
            ·{" "}
            {formatEventTimeRangeIt(
              proposal.activityDraft.startsAt,
              proposal.activityDraft.endsAt,
            )}
          </p>
          <p className="text-[17px] text-[#292524]">
            <MapPin className="mr-1.5 inline h-5 w-5 text-[#C8470B]" />
            {proposal.activityDraft.locationLabel}
          </p>
          <div className="rounded-2xl border border-[#D8D4C9] bg-[#FAF9F6] p-3.5">
            <p className="flex items-center gap-2 text-[17px] font-bold text-[#0F172A]">
              <Users className="h-5 w-5 text-[#1D4ED8]" />
              Persone da invitare (libere di accettare)
            </p>
            <ul className="mt-2 space-y-1 text-[16px] text-[#292524]">
              {proposal.activityDraft.suggestedParticipants.map((p) => (
                <li key={p.userId}>
                  <strong>{p.displayName}</strong> (
                  {getNeighborhoodLabel(p.neighborhood)}) —{" "}
                  {p.availabilityStatus === "compatible"
                    ? "orario compatibile"
                    : "orario non condiviso, deciderà con l'invito"}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[15px] text-[#44403C]">
              {proposal.activityDraft.availabilitySummaryIt}
            </p>
          </div>
          {proposal.activityDraft.accessibilityTags.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {proposal.activityDraft.accessibilityTags.map((tag) => (
                <Badge key={tag} tone="sky">
                  {getAccessibilityLabel(tag)}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Grounded Italian explanation */}
      <div className="rounded-2xl border border-[#CFE8D7] bg-[#F2FBF5] p-4">
        <p className="text-[17px] font-extrabold text-[#14532D]">
          Perché questa proposta
        </p>
        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[17px] text-[#1A1A1A]">
          {proposal.reasonsIt.map((reason, idx) => (
            <li key={idx}>{reason}</li>
          ))}
        </ul>
      </div>

      {/* Explicit Confirmation CTA */}
      <div className="pt-1">
        {confirmed ? (
          <div className="rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] p-3.5 text-center text-[18px] font-bold text-[#14532D]">
            Azione confermata con successo!
          </div>
        ) : (
          <>
            <p className="mb-2.5 text-[15px] font-medium text-[#44403C]">
              Nessun evento o invito viene creato finché non premi il pulsante qui sotto.
            </p>
            <Button
              variant="primary"
              size="lg"
              fullWidth
              disabled={busy}
              onClick={() => onRequestConfirm(proposal)}
            >
              {proposal.requiresConfirmationAction === "join_event" ? (
                <>
                  <CheckCircle2 className="h-5 w-5" />
                  Conferma partecipazione
                </>
              ) : proposal.requiresConfirmationAction === "request_connection" ? (
                <>
                  <UserPlus className="h-5 w-5" />
                  Invia richiesta di conoscenza
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-5 w-5" />
                  Conferma e invia inviti
                </>
              )}
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}
