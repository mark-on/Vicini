"use client";

import React, { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import { Minus, Plus } from "lucide-react";
import type { EventSummaryDTO } from "@/contracts";
import {
  CATEGORY_THEMES,
  formatEventDateTile,
  formatEventTimeRangeIt,
} from "@/lib/format";

interface LeafletEventMapProps {
  events: EventSummaryDTO[];
  center: [number, number];
  zoom: number;
  selectedEventId: string | null;
  userPosition: [number, number] | null;
  onSelectEvent: (event: EventSummaryDTO) => void;
  onTileError: () => void;
}

const CATEGORY_SYMBOL: Record<string, string> = {
  passeggiate: "🌿",
  giardinaggio: "🌱",
  laboratorio_creativo: "🎨",
  lettura: "📖",
  caffe_chiacchiere: "☕",
  cucina_conviviale: "🍲",
  cultura_musei: "🏛",
  cinema_teatro: "🎭",
  musica: "🎵",
  giochi_carte: "🎲",
  ginnastica_dolce: "🧘",
  fotografia: "📷",
};

function MapController({
  center,
  zoom,
}: {
  center: [number, number];
  zoom: number;
}) {
  const map = useMap();

  useEffect(() => {
    map.setView(center, zoom, { animate: true });
  }, [map, center, zoom]);

  return null;
}

function AccessibleZoomControls() {
  const map = useMap();
  return (
    <div className="leaflet-top leaflet-right pointer-events-auto !top-3 !right-3 flex flex-col gap-2">
      <button
        type="button"
        onClick={() => map.zoomIn()}
        aria-label="Ingrandisci la mappa"
        className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#1B5E4A] bg-white text-[#0F172A] shadow-md hover:bg-[#E6F6EC] cursor-pointer"
      >
        <Plus className="h-6 w-6" />
      </button>
      <button
        type="button"
        onClick={() => map.zoomOut()}
        aria-label="Riduci la mappa"
        className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#1B5E4A] bg-white text-[#0F172A] shadow-md hover:bg-[#E6F6EC] cursor-pointer"
      >
        <Minus className="h-6 w-6" />
      </button>
    </div>
  );
}

export default function LeafletEventMap({
  events,
  center,
  zoom,
  selectedEventId,
  userPosition,
  onSelectEvent,
  onTileError,
}: LeafletEventMapProps) {
  const tileErrorsRef = useRef(0);

  const userIcon = useMemo(
    () =>
      L.divIcon({
        className: "vicini-user-pin",
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        html: `<div style="width:24px;height:24px;border-radius:9999px;background:#1D4ED8;border:4px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.35);" aria-label="La tua posizione attuale"></div>`,
      }),
    [],
  );

  return (
    <div className="relative overflow-hidden rounded-3xl border-2 border-[#D8D4C9] bg-[#E8EFE8]">
      <MapContainer
        center={center}
        zoom={zoom}
        zoomControl={false}
        scrollWheelZoom={false}
        className="h-[56dvh] min-h-[380px] max-h-[540px] w-full"
        aria-label="Mappa interattiva degli eventi di quartiere"
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          eventHandlers={{
            tileerror: () => {
              tileErrorsRef.current += 1;
              if (tileErrorsRef.current >= 4) {
                onTileError();
              }
            },
          }}
        />
        <MapController center={center} zoom={zoom} />
        <AccessibleZoomControls />

        {userPosition ? (
          <Marker position={userPosition} icon={userIcon} title="La tua posizione attuale" />
        ) : null}

        {events.map((evt) => {
          const theme = CATEGORY_THEMES[evt.categoryTag];
          const isSelected = evt.id === selectedEventId;
          const symbol = CATEGORY_SYMBOL[evt.categoryTag] ?? "📍";
          const tile = formatEventDateTile(evt.startsAt);
          const time = formatEventTimeRangeIt(evt.startsAt, evt.endsAt);
          const accessibleLabel = `${evt.title} — ${tile.weekday} ${tile.dayMonth} ${time} — ${evt.spotsRemaining} posti disponibili`;

          const icon = L.divIcon({
            className: "vicini-event-marker",
            iconSize: [48, 48],
            iconAnchor: [24, 24],
            html: `<div style="
              width:48px;height:48px;border-radius:9999px;
              background:${theme.markerBg};
              border:${isSelected ? "4px solid #0F172A" : "3px solid #FFFFFF"};
              box-shadow:0 4px 12px rgba(15,23,42,0.28);
              display:flex;align-items:center;justify-content:center;
              font-size:22px;transform:${isSelected ? "scale(1.12)" : "scale(1)"};
            ">${symbol}</div>`,
          });

          return (
            <Marker
              key={evt.id}
              position={[evt.publicLatitude, evt.publicLongitude]}
              icon={icon}
              title={accessibleLabel}
              alt={accessibleLabel}
              eventHandlers={{
                click: () => onSelectEvent(evt),
              }}
            />
          );
        })}
      </MapContainer>

      <div className="flex items-center justify-between border-t border-[#DFDBD0] bg-white px-4 py-2 text-[14px] text-[#44403C]">
        <span>Tocca un simbolo sulla mappa per vedere i dettagli</span>
        <span>&copy; OpenStreetMap contributors</span>
      </div>
    </div>
  );
}
