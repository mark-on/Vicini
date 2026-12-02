"use client";

import React, { useState } from "react";
import { Check, MapPin, Plus, X } from "lucide-react";
import {
  ACCESSIBILITY_TAGS,
  INTEREST_TAGS,
  PUBLIC_VENUE_PRESETS,
  type AccessibilityTag,
  type ConnectionSummaryDTO,
  type CreateEventRequest,
  type InterestTag,
  type PublicVenueId,
} from "@/contracts";
import { Button, ConfirmDialog, ErrorBanner } from "@/components/ui/Primitives";
import {
  getAccessibilityLabel,
  getInterestLabel,
  getNeighborhoodLabel,
} from "@/lib/format";
import { viciniApi, ViciniApiError } from "@/lib/api-client";
import {
  addDaysToDateStr,
  getRomeDateParts,
  romeLocalToIso,
} from "@/lib/vic-event-draft";

interface CreateEventModalProps {
  open: boolean;
  connections: ConnectionSummaryDTO[];
  onClose: () => void;
  onCreated: (meta: { isDemoFallback: boolean }) => void | Promise<void>;
}

function defaultDateValue(): string {
  const today = getRomeDateParts(new Date());
  return addDaysToDateStr(today.dateStr, 2);
}

export function CreateEventModal({
  open,
  connections,
  onClose,
  onCreated,
}: CreateEventModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryTag, setCategoryTag] = useState<InterestTag>("passeggiate");
  const [venueId, setVenueId] = useState<PublicVenueId>(
    PUBLIC_VENUE_PRESETS[0]!.id,
  );
  const [dateStr, setDateStr] = useState("");
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("11:30");
  const [maxParticipants, setMaxParticipants] = useState(8);
  const [accessibilityTags, setAccessibilityTags] = useState<AccessibilityTag[]>([
    "senza_barriere",
    "ritmo_calmo",
  ]);
  const [inviteIds, setInviteIds] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (!open || dateStr) return;
    const timer = window.setTimeout(() => {
      setDateStr(defaultDateValue());
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, dateStr]);

  if (!open) return null;

  const selectedVenue =
    PUBLIC_VENUE_PRESETS.find((v) => v.id === venueId) ??
    PUBLIC_VENUE_PRESETS[0]!;

  function toggleAccessibility(tag: AccessibilityTag) {
    setAccessibilityTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  }

  function toggleInvite(userId: string) {
    setInviteIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId],
    );
  }

  function validateBeforeConfirm(): boolean {
    setError(null);
    if (title.trim().length < 4) {
      setError("Scrivi un titolo di almeno 4 caratteri.");
      return false;
    }
    if (description.trim().length < 10) {
      setError("Aggiungi una breve descrizione (almeno 10 caratteri).");
      return false;
    }
    const startIso = romeLocalToIso(dateStr, startTime);
    const endIso = romeLocalToIso(dateStr, endTime);
    if (!startIso || !endIso || Date.parse(endIso) <= Date.parse(startIso)) {
      setError("L'orario di fine deve essere successivo all'orario di inizio.");
      return false;
    }
    if (Date.parse(startIso) <= Date.now()) {
      setError("Scegli una data e un orario futuri.");
      return false;
    }
    return true;
  }

  async function handlePublish() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const startsAt = romeLocalToIso(dateStr, startTime);
      const endsAt = romeLocalToIso(dateStr, endTime);
      const payload: CreateEventRequest = {
        title: title.trim(),
        description: description.trim(),
        categoryTag,
        secondaryTags: [],
        venueId,
        startsAt,
        endsAt,
        maxParticipants,
        accessibilityTags,
        ...(inviteIds.length > 0 ? { inviteConnectionIds: inviteIds } : {}),
      };
      const res = await viciniApi.createEvent(payload);
      setConfirmOpen(false);
      setTitle("");
      setDescription("");
      setInviteIds([]);
      await onCreated({ isDemoFallback: res.isDemoFallback });
      onClose();
    } catch (err) {
      setConfirmOpen(false);
      setError(
        err instanceof ViciniApiError
          ? err.message
          : "Impossibile pubblicare l'evento. Controlla i dati e riprova.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[1150] flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-event-title"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-[#DFDBD0] bg-white p-6 shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="create-event-title"
              className="text-[24px] font-extrabold text-[#0F172A]"
            >
              Crea un nuovo evento
            </h2>
            <p className="mt-1 text-[16px] text-[#44403C]">
              Scegli sempre uno spazio pubblico di quartiere. Non vengono mai chiesti indirizzi privati.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi creazione evento"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F3F1EA] hover:bg-[#E7E4DA] cursor-pointer"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <form
          className="mt-5 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (validateBeforeConfirm()) {
              setConfirmOpen(true);
            }
          }}
        >
          {error ? <ErrorBanner message={error} /> : null}

          <div>
            <label
              htmlFor="evt-title"
              className="block text-[18px] font-bold text-[#0F172A]"
            >
              Titolo dell&apos;attività
            </label>
            <input
              id="evt-title"
              type="text"
              required
              minLength={4}
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Es. Caffè e due chiacchiere al centro civico"
              className="mt-1.5 min-h-[52px] w-full rounded-2xl border-2 border-[#CFCBC0] bg-white px-4 text-[18px] text-[#0F172A]"
            />
          </div>

          <div>
            <label
              htmlFor="evt-category"
              className="block text-[18px] font-bold text-[#0F172A]"
            >
              Categoria
            </label>
            <select
              id="evt-category"
              value={categoryTag}
              onChange={(e) => setCategoryTag(e.target.value as InterestTag)}
              className="mt-1.5 min-h-[52px] w-full rounded-2xl border-2 border-[#CFCBC0] bg-white px-4 text-[18px] text-[#0F172A]"
            >
              {INTEREST_TAGS.map((tag) => (
                <option key={tag} value={tag}>
                  {getInterestLabel(tag)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="evt-venue"
              className="block text-[18px] font-bold text-[#0F172A]"
            >
              Luogo pubblico autorizzato
            </label>
            <select
              id="evt-venue"
              value={venueId}
              onChange={(e) => setVenueId(e.target.value as PublicVenueId)}
              className="mt-1.5 min-h-[52px] w-full rounded-2xl border-2 border-[#CFCBC0] bg-white px-4 text-[18px] text-[#0F172A]"
            >
              {PUBLIC_VENUE_PRESETS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.venueName} ({getNeighborhoodLabel(v.neighborhood)})
                </option>
              ))}
            </select>
            <p className="mt-1 flex items-center gap-1.5 text-[15px] text-[#44403C]">
              <MapPin className="h-4 w-4 shrink-0 text-[#1B5E4A]" />
              {selectedVenue.locationLabel}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="evt-date"
                className="block text-[17px] font-bold text-[#0F172A]"
              >
                Data
              </label>
              <input
                id="evt-date"
                type="date"
                required
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="mt-1.5 min-h-[52px] w-full rounded-2xl border-2 border-[#CFCBC0] bg-white px-3 text-[18px]"
              />
            </div>
            <div>
              <label
                htmlFor="evt-start"
                className="block text-[17px] font-bold text-[#0F172A]"
              >
                Inizio
              </label>
              <input
                id="evt-start"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1.5 min-h-[52px] w-full rounded-2xl border-2 border-[#CFCBC0] bg-white px-3 text-[18px]"
              />
            </div>
            <div>
              <label
                htmlFor="evt-end"
                className="block text-[17px] font-bold text-[#0F172A]"
              >
                Fine
              </label>
              <input
                id="evt-end"
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="mt-1.5 min-h-[52px] w-full rounded-2xl border-2 border-[#CFCBC0] bg-white px-3 text-[18px]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="evt-max"
              className="block text-[18px] font-bold text-[#0F172A]"
            >
              Numero massimo di partecipanti ({maxParticipants})
            </label>
            <input
              id="evt-max"
              type="range"
              min={2}
              max={20}
              value={maxParticipants}
              onChange={(e) => setMaxParticipants(Number(e.target.value))}
              className="mt-2 h-3 w-full accent-[#1B5E4A]"
            />
          </div>

          <div>
            <label
              htmlFor="evt-desc"
              className="block text-[18px] font-bold text-[#0F172A]"
            >
              Descrizione breve
            </label>
            <textarea
              id="evt-desc"
              required
              rows={3}
              minLength={10}
              maxLength={800}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Spiega con parole semplici come si svolgerà l'incontro..."
              className="mt-1.5 w-full rounded-2xl border-2 border-[#CFCBC0] bg-white p-3.5 text-[18px]"
            />
          </div>

          <fieldset>
            <legend className="text-[18px] font-bold text-[#0F172A]">
              Accessibilità e ritmo
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {ACCESSIBILITY_TAGS.map((tag) => {
                const active = accessibilityTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleAccessibility(tag)}
                    className={`inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl border-2 px-3.5 py-2 text-[16px] font-bold cursor-pointer ${
                      active
                        ? "border-[#1B5E4A] bg-[#E6F6EC] text-[#14532D]"
                        : "border-[#D8D4C9] bg-white text-[#292524]"
                    }`}
                  >
                    {active ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    {getAccessibilityLabel(tag)}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {connections.length > 0 ? (
            <fieldset>
              <legend className="text-[18px] font-bold text-[#0F172A]">
                Invita conoscenze (facoltativo)
              </legend>
              <p className="mt-0.5 text-[15px] text-[#44403C]">
                Ogni persona invitata potrà decidere liberamente se accettare.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {connections.map((conn) => {
                  const selected = inviteIds.includes(conn.otherUserId);
                  return (
                    <button
                      key={conn.otherUserId}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleInvite(conn.otherUserId)}
                      className={`inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 px-4 py-2 text-[16px] font-bold cursor-pointer ${
                        selected
                          ? "border-[#6D28D9] bg-[#EFEAFE] text-[#3B0764]"
                          : "border-[#D8D4C9] bg-white text-[#292524]"
                      }`}
                    >
                      {selected ? <Check className="h-4 w-4" /> : null}
                      {conn.displayName}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : null}

          <div className="flex flex-col gap-3 pt-2 sm:flex-row-reverse">
            <Button type="submit" variant="primary" size="lg" fullWidth>
              Rivedi e pubblica
            </Button>
            <Button variant="soft" size="lg" fullWidth onClick={onClose}>
              Annulla
            </Button>
          </div>
        </form>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Confermi la pubblicazione?"
        description={`Pubblicheremo "${title.trim()}" presso ${selectedVenue.venueName} il ${dateStr} dalle ${startTime} alle ${endTime}.${
          inviteIds.length > 0
            ? ` Invieremo inoltre ${inviteIds.length} inviti da confermare.`
            : ""
        }`}
        confirmLabel="Sì, pubblica evento"
        cancelLabel="Torna indietro"
        busy={submitting}
        onConfirm={() => void handlePublish()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
