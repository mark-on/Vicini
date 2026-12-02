"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertCircle,
  List,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  X,
} from "lucide-react";
import {
  DEFAULT_CITY_MAP_CENTER,
  NEIGHBORHOODS,
  PUBLIC_NEIGHBORHOOD_MAP_CENTERS,
  type EventSummaryDTO,
  type Neighborhood,
} from "@/contracts";
import { Badge, Button, Card, EmptyState } from "@/components/ui/Primitives";
import { EventCard } from "@/components/events/EventCard";
import {
  formatEventDateTile,
  formatEventTimeRangeIt,
  getAccessibilityLabel,
  getInterestLabel,
  getNeighborhoodLabel,
} from "@/lib/format";

const LeafletEventMap = dynamic(() => import("./LeafletEventMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[360px] w-full items-center justify-center rounded-3xl border-2 border-[#D8D4C9] bg-[#EEF2EC] text-[18px] font-bold text-[#1B5E4A]">
      Caricamento mappa interattiva...
    </div>
  ),
});

interface DiscoverMapSectionProps {
  events: EventSummaryDTO[];
  initialNeighborhood?: Neighborhood | "all";
  defaultView?: "map" | "list";
  busyEventId?: string | null;
  onNeighborhoodChange?: (value: Neighborhood | "all") => void;
  onInspectEvent: (event: EventSummaryDTO) => void;
  onJoinEvent: (event: EventSummaryDTO) => void;
  onLeaveEvent: (event: EventSummaryDTO) => void;
}

export function DiscoverMapSection({
  events,
  initialNeighborhood = "all",
  defaultView = "map",
  busyEventId = null,
  onNeighborhoodChange,
  onInspectEvent,
  onJoinEvent,
  onLeaveEvent,
}: DiscoverMapSectionProps) {
  const [viewMode, setViewMode] = useState<"map" | "list">(defaultView);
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
      center: [DEFAULT_CITY_MAP_CENTER.centerLat, DEFAULT_CITY_MAP_CENTER.centerLng],
      zoom: DEFAULT_CITY_MAP_CENTER.zoom,
    };
  }, [neighborhood, userPosition]);

  function handleNeighborhoodSelect(next: Neighborhood | "all") {
    setNeighborhood(next);
    setUserPosition(null);
    setGeoMessage(null);
    onNeighborhoodChange?.(next);
  }

  function handleLocateMe() {
    setGeoMessage(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoMessage(
        "La posizione del dispositivo non è disponibile in questo browser. Puoi scegliere il quartiere qui sopra.",
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserPosition([pos.coords.latitude, pos.coords.longitude]);
        setGeoMessage(
          "Mappa centrata vicino a te. La tua posizione resta solo sul dispositivo e non viene mai salvata.",
        );
      },
      () => {
        setGeoMessage(
          "Posizione non condivisa: nessun problema, puoi scegliere un quartiere dall'elenco.",
        );
      },
      { timeout: 6000 },
    );
  }

  const effectiveMode = tileUnavailable ? "list" : viewMode;

  return (
    <section aria-label="Mappa ed elenco attività" className="space-y-4">
      {/* Prominent Accessible Map / List Toggle */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div
          role="group"
          aria-label="Modalità di visualizzazione eventi"
          className="flex min-w-0 flex-1 gap-1 min-[380px]:gap-2 rounded-2xl border border-[#DFDBD0] bg-[#F2F0E9] p-1 min-[380px]:p-1.5"
        >
          <button
            type="button"
            aria-pressed={effectiveMode === "map"}
            onClick={() => {
              setTileUnavailable(false);
              setViewMode("map");
            }}
            className={`flex min-h-[48px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 min-[380px]:px-3 py-2 text-[15px] min-[380px]:text-[17px] font-bold cursor-pointer ${
              effectiveMode === "map"
                ? "bg-[#1B5E4A] text-white shadow-sm"
                : "text-[#1A1A1A] hover:bg-white/70"
            }`}
          >
            <MapIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="truncate">Vista Mappa</span>
          </button>
          <button
            type="button"
            aria-pressed={effectiveMode === "list"}
            onClick={() => setViewMode("list")}
            className={`flex min-h-[48px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 min-[380px]:px-3 py-2 text-[15px] min-[380px]:text-[17px] font-bold cursor-pointer ${
              effectiveMode === "list"
                ? "bg-[#1B5E4A] text-white shadow-sm"
                : "text-[#1A1A1A] hover:bg-white/70"
            }`}
          >
            <List className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="truncate">Vista Elenco</span>
          </button>
        </div>
      </div>

      {/* Neighborhood selector + Opt-in Geolocation */}
      <div className="flex flex-col gap-2.5 sm:flex-row">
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
            className="min-h-[48px] w-full max-w-full rounded-2xl border-2 border-[#CFCBC0] bg-white px-3 min-[380px]:px-4 text-[16px] min-[380px]:text-[17px] font-semibold text-[#0F172A]"
          >
            <option value="all">Tutti i quartieri</option>
            {NEIGHBORHOODS.map((n) => (
              <option key={n} value={n}>
                Quartiere: {getNeighborhoodLabel(n)}
              </option>
            ))}
          </select>
        </div>

        <Button variant="soft" onClick={handleLocateMe}>
          <LocateFixed className="h-5 w-5 text-[#1B5E4A]" aria-hidden="true" />
          Centra vicino a me
        </Button>
      </div>

      {geoMessage ? (
        <p className="rounded-2xl border border-[#B5D6FA] bg-[#E6F2FE] px-4 py-2.5 text-[16px] font-semibold text-[#1E3A8A]">
          {geoMessage}
        </p>
      ) : null}

      {tileUnavailable ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border-2 border-[#F5C573] bg-[#FFF4E0] p-4 text-[#7C2D12]"
        >
          <AlertCircle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
          <p className="text-[17px] font-semibold">
            Mappa non disponibile al momento: ecco l&apos;elenco completo degli eventi.
          </p>
        </div>
      ) : null}

      {effectiveMode === "map" ? (
        <div className="space-y-3">
          <LeafletEventMap
            events={events}
            center={mapCenter.center}
            zoom={mapCenter.zoom}
            selectedEventId={selectedEvent?.id ?? null}
            userPosition={userPosition}
            onSelectEvent={(evt) => setSelectedEvent(evt)}
            onTileError={() => setTileUnavailable(true)}
          />

          {/* Uncluttered Accessible Preview Card when marker is selected */}
          {selectedEvent ? (
            <Card
              tone="white"
              className="border-2 border-[#1B5E4A] shadow-lg"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Badge tone="sage">
                    {getInterestLabel(selectedEvent.categoryTag)}
                  </Badge>
                  <h3 className="mt-1.5 text-[21px] font-extrabold text-[#0F172A]">
                    {selectedEvent.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  aria-label="Chiudi anteprima evento"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F3F1EA] hover:bg-[#E7E4DA] cursor-pointer"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>

              <div className="mt-3 space-y-1.5 text-[17px] text-[#292524]">
                <p>
                  <strong>
                    {formatEventDateTile(selectedEvent.startsAt).weekday}{" "}
                    {formatEventDateTile(selectedEvent.startsAt).dayMonth}
                  </strong>{" "}
                  ·{" "}
                  {formatEventTimeRangeIt(
                    selectedEvent.startsAt,
                    selectedEvent.endsAt,
                  )}
                </p>
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-5 w-5 shrink-0 text-[#C8470B]" />
                  {selectedEvent.locationLabel}
                </p>
                <p className="font-semibold text-[#14532D]">
                  {selectedEvent.spotsRemaining} posti disponibili su{" "}
                  {selectedEvent.maxParticipants}
                </p>
              </div>

              {selectedEvent.accessibilityTags.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedEvent.accessibilityTags.map((tag) => (
                    <Badge key={tag} tone="sky">
                      {getAccessibilityLabel(tag)}
                    </Badge>
                  ))}
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-2.5">
                {selectedEvent.viewerStatus === "none" &&
                selectedEvent.spotsRemaining > 0 ? (
                  <Button
                    variant="primary"
                    disabled={busyEventId === selectedEvent.id}
                    onClick={() => onJoinEvent(selectedEvent)}
                  >
                    Partecipa
                  </Button>
                ) : selectedEvent.viewerStatus === "joined" ? (
                  <Button
                    variant="soft"
                    disabled={busyEventId === selectedEvent.id}
                    onClick={() => onLeaveEvent(selectedEvent)}
                  >
                    Lascia evento
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  onClick={() => onInspectEvent(selectedEvent)}
                >
                  Vedi dettagli
                </Button>
                <Button
                  variant="soft"
                  onClick={() => setSelectedEvent(null)}
                >
                  Chiudi
                </Button>
              </div>
            </Card>
          ) : null}
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          title="Nessuna attività trovata in questa zona"
          description="Prova a selezionare 'Tutti i quartieri' o a cambiare categoria."
          action={
            neighborhood !== "all" ? (
              <Button
                variant="soft"
                onClick={() => handleNeighborhoodSelect("all")}
              >
                Mostra tutti i quartieri
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {events.map((evt) => (
            <EventCard
              key={evt.id}
              event={evt}
              busy={busyEventId === evt.id}
              onInspect={onInspectEvent}
              onJoin={onJoinEvent}
              onLeave={onLeaveEvent}
            />
          ))}
        </div>
      )}
    </section>
  );
}
