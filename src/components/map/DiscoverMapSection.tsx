"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { AlertCircle, Calendar, LocateFixed, MapPin, X } from "lucide-react";
import {
  DEFAULT_CITY_MAP_CENTER,
  NEIGHBORHOODS,
  PUBLIC_NEIGHBORHOOD_MAP_CENTERS,
  type EventSummaryDTO,
  type Neighborhood,
} from "@/contracts";
import { Button, EmptyState } from "@/components/ui/Primitives";
import { EventCard } from "@/components/events/EventCard";
import {
  formatEventDateTile,
  formatEventTimeRangeIt,
  getAccessibilityLabel,
  getNeighborhoodLabel,
} from "@/lib/format";

const LeafletEventMap = dynamic(() => import("./LeafletEventMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[56dvh] min-h-[380px] max-h-[540px] w-full items-center justify-center rounded-3xl border border-[#D8D4C9] bg-[#EEF2EC] text-[18px] font-bold text-[#1B5E4A]">
      Caricamento mappa...
    </div>
  ),
});

interface DiscoverMapSectionProps {
  events: EventSummaryDTO[];
  initialNeighborhood?: Neighborhood | "all";
  onNeighborhoodChange?: (value: Neighborhood | "all") => void;
  onInspectEvent: (event: EventSummaryDTO) => void;
  onSwitchToList?: () => void;
}

export function DiscoverMapSection({
  events,
  initialNeighborhood = "all",
  onNeighborhoodChange,
  onInspectEvent,
  onSwitchToList,
}: DiscoverMapSectionProps) {
  const [neighborhood, setNeighborhood] = useState<Neighborhood | "all">(
    initialNeighborhood,
  );
  const [selectedEvent, setSelectedEvent] = useState<EventSummaryDTO | null>(
    null,
  );
  const [tileUnavailable, setTileUnavailable] = useState(false);
  const [userPosition, setUserPosition] = useState<[number, number] | null>(
    null,
  );
  const [geoMessage, setGeoMessage] = useState<string | null>(null);

  const mapCenter = useMemo<{ center: [number, number]; zoom: number }>(() => {
    if (userPosition) {
      return { center: userPosition, zoom: 14 };
    }
    if (neighborhood !== "all") {
      const preset = PUBLIC_NEIGHBORHOOD_MAP_CENTERS[neighborhood];
      return { center: [preset.centerLat, preset.centerLng], zoom: preset.zoom };
    }
    return {
      center: [
        DEFAULT_CITY_MAP_CENTER.centerLat,
        DEFAULT_CITY_MAP_CENTER.centerLng,
      ],
      zoom: DEFAULT_CITY_MAP_CENTER.zoom,
    };
  }, [neighborhood, userPosition]);

  // Keep selected event aligned with filtered events list
  const activeSelectedEvent = useMemo(() => {
    if (!selectedEvent) return null;
    return events.find((e) => e.id === selectedEvent.id) ?? null;
  }, [events, selectedEvent]);

  function handleNeighborhoodSelect(next: Neighborhood | "all") {
    setNeighborhood(next);
    setUserPosition(null);
    setGeoMessage(null);
    setSelectedEvent(null);
    onNeighborhoodChange?.(next);
  }

  function handleLocateMe() {
    setGeoMessage(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoMessage(
        "Posizione non disponibile in questo browser. Puoi scegliere il quartiere qui sopra.",
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserPosition([pos.coords.latitude, pos.coords.longitude]);
        setGeoMessage("Mappa centrata vicino a te.");
      },
      () => {
        setGeoMessage(
          "Posizione non condivisa: puoi scegliere un quartiere dall'elenco.",
        );
      },
      { timeout: 6000 },
    );
  }

  if (tileUnavailable) {
    return (
      <section aria-label="Elenco alternativo degli eventi" className="space-y-4">
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-[#F5C573] bg-[#FFF4E0] p-4 text-[#7C2D12]"
        >
          <AlertCircle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
          <p className="text-[17px] font-semibold">
            Mappa non disponibile al momento: ecco l&apos;elenco degli eventi.
          </p>
        </div>
        {events.length === 0 ? (
          <EmptyState
            title="Nessuna attività trovata"
            description="Prova a cambiare categoria o quartiere."
          />
        ) : (
          <div className="space-y-3.5">
            {events.map((evt) => (
              <EventCard
                key={evt.id}
                event={evt}
                discover
                onInspect={onInspectEvent}
              />
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <section aria-label="Mappa degli eventi" className="space-y-3">
      {/* Minimal single-row neighborhood & locate controls to maximize map area */}
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor="map-neighborhood" className="sr-only">
            Scegli quartiere
          </label>
          <select
            id="map-neighborhood"
            value={neighborhood}
            onChange={(e) =>
              handleNeighborhoodSelect(e.target.value as Neighborhood | "all")
            }
            className="min-h-[48px] w-full max-w-full rounded-2xl border border-[#CFCBC0] bg-white px-3 text-[16px] font-semibold text-[#0F172A]"
          >
            <option value="all">Tutti i quartieri</option>
            {NEIGHBORHOODS.map((n) => (
              <option key={n} value={n}>
                {getNeighborhoodLabel(n)}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleLocateMe}
          aria-label="Centra mappa vicino a me"
          className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-2xl border border-[#D8D4C9] bg-white px-3.5 py-2 text-[15px] font-bold text-[#0F172A] hover:bg-[#F3F1EA] cursor-pointer"
        >
          <LocateFixed
            className="h-5 w-5 shrink-0 text-[#1B5E4A]"
            aria-hidden="true"
          />
          <span className="hidden min-[380px]:inline">Vicino a me</span>
        </button>
      </div>

      {geoMessage ? (
        <p
          role="status"
          className="rounded-2xl border border-[#B5D6FA] bg-[#E6F2FE] px-3.5 py-2 text-[15px] font-semibold text-[#1E3A8A]"
        >
          {geoMessage}
        </p>
      ) : null}

      <LeafletEventMap
        events={events}
        center={mapCenter.center}
        zoom={mapCenter.zoom}
        selectedEventId={activeSelectedEvent?.id ?? null}
        userPosition={userPosition}
        onSelectEvent={(evt) => setSelectedEvent(evt)}
        onTileError={() => setTileUnavailable(true)}
      />

      {/* Selected Marker Event Card */}
      {activeSelectedEvent ? (
        <article
          aria-label="Evento selezionato sulla mappa"
          className="rounded-3xl border-2 border-[#1B5E4A] bg-white p-4 sm:p-5 shadow-md space-y-3"
        >
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-[21px] font-extrabold leading-snug text-[#0F172A]">
              {activeSelectedEvent.title}
            </h2>
            <button
              type="button"
              onClick={() => setSelectedEvent(null)}
              aria-label="Chiudi anteprima evento"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F3F1EA] text-[#0F172A] hover:bg-[#E7E4DA] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-1.5 text-[17px] text-[#292524]">
            <p className="flex items-center gap-2 font-semibold text-[#1A1A1A]">
              <Calendar
                className="h-5 w-5 shrink-0 text-[#1B5E4A]"
                aria-hidden="true"
              />
              <span>
                {formatEventDateTile(activeSelectedEvent.startsAt).weekday}{" "}
                {formatEventDateTile(activeSelectedEvent.startsAt).dayMonth} ·{" "}
                {formatEventTimeRangeIt(
                  activeSelectedEvent.startsAt,
                  activeSelectedEvent.endsAt,
                )}
              </span>
            </p>
            <p className="flex items-start gap-2 text-[#44403C]">
              <MapPin
                className="mt-0.5 h-5 w-5 shrink-0 text-[#C8470B]"
                aria-hidden="true"
              />
              <span>
                {activeSelectedEvent.venueName} ·{" "}
                {getNeighborhoodLabel(activeSelectedEvent.neighborhood)}
              </span>
            </p>
          </div>

          {activeSelectedEvent.accessibilityTags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {activeSelectedEvent.accessibilityTags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-[#F3F1EA] px-3 py-1 text-[15px] font-semibold text-[#292524]"
                >
                  {getAccessibilityLabel(tag)}
                </span>
              ))}
            </div>
          ) : null}

          <Button
            variant="primary"
            fullWidth
            onClick={() => onInspectEvent(activeSelectedEvent)}
          >
            Scopri di più
          </Button>
        </article>
      ) : null}

      {onSwitchToList ? (
        <div className="text-center pt-1">
          <button
            type="button"
            onClick={onSwitchToList}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full px-4 py-2 text-[16px] font-bold text-[#1B5E4A] underline underline-offset-4 hover:bg-[#E6F6EC] cursor-pointer"
          >
            Preferisci leggere l&apos;elenco completo? Vai a Elenco
          </button>
        </div>
      ) : null}
    </section>
  );
}
