import React from "react";
import {
  Activity,
  BookOpen,
  Camera,
  Coffee,
  Dices,
  Film,
  Footprints,
  Landmark,
  Music,
  Palette,
  Sprout,
  UtensilsCrossed,
} from "lucide-react";
import type { InterestTag } from "@/contracts";

export function CategoryIcon({
  tag,
  className = "h-6 w-6",
}: {
  tag: InterestTag;
  className?: string;
}) {
  switch (tag) {
    case "passeggiate":
      return <Footprints className={className} aria-hidden="true" />;
    case "lettura":
      return <BookOpen className={className} aria-hidden="true" />;
    case "laboratorio_creativo":
      return <Palette className={className} aria-hidden="true" />;
    case "caffe_chiacchiere":
      return <Coffee className={className} aria-hidden="true" />;
    case "giardinaggio":
      return <Sprout className={className} aria-hidden="true" />;
    case "cultura_musei":
      return <Landmark className={className} aria-hidden="true" />;
    case "cucina_conviviale":
      return <UtensilsCrossed className={className} aria-hidden="true" />;
    case "giochi_carte":
      return <Dices className={className} aria-hidden="true" />;
    case "cinema_teatro":
      return <Film className={className} aria-hidden="true" />;
    case "musica":
      return <Music className={className} aria-hidden="true" />;
    case "ginnastica_dolce":
      return <Activity className={className} aria-hidden="true" />;
    case "fotografia":
      return <Camera className={className} aria-hidden="true" />;
    default:
      return <Sprout className={className} aria-hidden="true" />;
  }
}

/**
 * Friendly illustrated artwork for modular Daily Question option cards,
 * pairing accessible colors with clear Italian alt-text support.
 */
export function DailyQuestionIllustration({
  tag,
  altText,
}: {
  tag?: InterestTag;
  altText: string;
}) {
  switch (tag) {
    case "passeggiate":
    case "ginnastica_dolce":
      return (
        <svg
          width="52"
          height="52"
          viewBox="0 0 56 56"
          role="img"
          aria-label={altText}
        >
          <circle cx="28" cy="12" r="5.5" fill="#15803D" />
          <path
            d="M27 19L23 31L17 44M27 19L33 28L39 44M24 22L17 28M29 22L38 25"
            stroke="#15803D"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "laboratorio_creativo":
      return (
        <svg
          width="52"
          height="52"
          viewBox="0 0 56 56"
          role="img"
          aria-label={altText}
        >
          <path
            d="M28 9C16 9 8 18 8 28.5C8 39 16.5 46 25.5 46C29.5 46 31.5 43.5 31.5 41C31.5 39 30 37.5 30 36C30 34 31.5 32.5 34 32.5H39C45 32.5 48 28.5 48 23.5C48 15 39 9 28 9Z"
            fill="#F5C065"
            stroke="#92400E"
            strokeWidth="2.5"
          />
          <circle cx="19" cy="23" r="3.5" fill="#DC2626" />
          <circle cx="28" cy="18" r="3.5" fill="#2563EB" />
          <circle cx="37" cy="22" r="3.5" fill="#16A34A" />
          <circle cx="19" cy="34" r="3.5" fill="#7C3AED" />
          <path
            d="M34 45L47 16"
            stroke="#7C2D12"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case "lettura":
      return (
        <svg
          width="52"
          height="52"
          viewBox="0 0 56 56"
          role="img"
          aria-label={altText}
        >
          <path
            d="M28 16C22 12 13 12 8 15V41C13 38 22 38 28 42C34 38 43 38 48 41V15C43 12 34 12 28 16Z"
            fill="#FFFFFF"
            stroke="#6D28D9"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <line
            x1="28"
            y1="16"
            x2="28"
            y2="42"
            stroke="#6D28D9"
            strokeWidth="3"
          />
          <path
            d="M14 23H22M14 30H22M34 23H42M34 30H42"
            stroke="#A78BFA"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case "caffe_chiacchiere":
    case "cucina_conviviale":
      return (
        <svg
          width="52"
          height="52"
          viewBox="0 0 56 56"
          role="img"
          aria-label={altText}
        >
          <path
            d="M20 15C20 11 23 11 23 7M28 15C28 11 31 11 31 7M36 15C36 11 39 11 39 7"
            stroke="#9A3412"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M12 22H42V32C42 40 36 45 27 45C18 45 12 40 12 32V22Z"
            fill="#7C2D12"
          />
          <path
            d="M42 25H46C49 25 51 27 51 30C51 33 49 35 46 35H42"
            stroke="#7C2D12"
            strokeWidth="3.5"
            fill="none"
          />
          <ellipse cx="27" cy="22" rx="15" ry="3.5" fill="#D97706" />
        </svg>
      );
    case "giardinaggio":
      return (
        <svg
          width="52"
          height="52"
          viewBox="0 0 56 56"
          role="img"
          aria-label={altText}
        >
          <path
            d="M28 46V24"
            stroke="#15803D"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M28 29C17 29 12 21 12 13C21 13 28 19 28 29Z"
            fill="#22C55E"
            stroke="#14532D"
            strokeWidth="2.2"
          />
          <path
            d="M28 25C39 25 44 17 44 10C35 10 28 15 28 25Z"
            fill="#16A34A"
            stroke="#14532D"
            strokeWidth="2.2"
          />
        </svg>
      );
    default:
      return (
        <span
          role="img"
          aria-label={altText}
          className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/80 text-[#1B5E4A]"
        >
          <CategoryIcon tag={tag ?? "caffe_chiacchiere"} className="h-8 w-8" />
        </span>
      );
  }
}
