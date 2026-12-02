import React from "react";

interface ViciniLogoProps {
  compact?: boolean;
  subtitle?: string;
}

export function ViciniLogo({ compact = false, subtitle }: ViciniLogoProps) {
  return (
    <div className="inline-flex min-w-0 items-center gap-1.5 min-[380px]:gap-2.5 select-none">
      <svg
        width={compact ? 38 : 48}
        height={compact ? 34 : 42}
        viewBox="0 0 64 56"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 ${
          compact ? "h-7 w-8 min-[380px]:h-[34px] min-[380px]:w-[38px]" : ""
        }`}
      >
        {/* Warm sun rays above */}
        <path
          d="M23 11L20 5M32 9V3M41 11L44 5"
          stroke="#F59E0B"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Left warm orange person */}
        <circle cx="21" cy="24" r="7.5" fill="#F97316" />
        <path
          d="M8 48C8 39.5 13.8 34.5 21.5 34.5C29.2 34.5 34 39.5 34 48C34 49.5 32.8 50.5 31.2 50.5H10.8C9.2 50.5 8 49.5 8 48Z"
          fill="#F97316"
        />
        {/* Right friendly green person */}
        <circle cx="43" cy="24" r="7.5" fill="#16A34A" />
        <path
          d="M30 48C30 39.5 35.2 34.5 43 34.5C50.8 34.5 56 39.5 56 48C56 49.5 54.8 50.5 53.2 50.5H32.8C31.2 50.5 30 49.5 30 48Z"
          fill="#16A34A"
        />
        {/* Subtle overlap bridge */}
        <path
          d="M21.5 34.5C26 34.5 30 36.8 32 40.5C30.2 44.5 27.5 48 25 50.5H10.8C9.2 50.5 8 49.5 8 48C8 39.5 13.8 34.5 21.5 34.5Z"
          fill="#F97316"
        />
      </svg>

      <div className="flex min-w-0 flex-col leading-none">
        <span
          className={`font-extrabold tracking-tight text-[#0F172A] ${
            compact
              ? "text-[19px] min-[380px]:text-[22px]"
              : "text-[28px]"
          }`}
        >
          Vicini
        </span>
        {subtitle ? (
          <span className="mt-0.5 truncate text-[12px] min-[380px]:text-[14px] font-semibold text-[#1B5E4A]">
            {subtitle}
          </span>
        ) : (
          <svg
            width={compact ? 58 : 74}
            height="8"
            viewBox="0 0 74 8"
            fill="none"
            aria-hidden="true"
            className={`mt-0.5 ${
              compact ? "w-[48px] min-[380px]:w-[58px]" : ""
            }`}
          >
            <path
              d="M3 5.5C22 1.2 52 1.2 71 5.5"
              stroke="#16A34A"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </svg>
        )}
      </div>
    </div>
  );
}

interface VicMascotProps {
  size?: "sm" | "md" | "lg";
  withBadge?: boolean;
  className?: string;
}

export function VicMascot({
  size = "md",
  withBadge = true,
  className = "",
}: VicMascotProps) {
  const sizeClasses =
    size === "sm"
      ? "h-11 w-11"
      : size === "md"
        ? "h-13 w-13 min-[360px]:h-16 min-[360px]:w-16"
        : "h-[124px] w-[124px]";
  const svgClass =
    size === "sm"
      ? "h-8 w-8"
      : size === "md"
        ? "h-10 w-10 min-[360px]:h-[50px] min-[360px]:w-[50px]"
        : "h-[96px] w-[96px]";

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full ${sizeClasses} ${
        withBadge
          ? "bg-gradient-to-b from-[#FF8A2B] to-[#EA580C] shadow-md ring-3 min-[360px]:ring-4 ring-white"
          : "bg-[#FFF3E3]"
      } ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 80 80"
        fill="none"
        className={svgClass}
      >
        {/* Warm sparkles */}
        <path
          d="M58 17L63 11M65 23L72 20M66 31L72 32"
          stroke={withBadge ? "#FFF7ED" : "#F59E0B"}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        {/* Antenna */}
        <line
          x1="40"
          y1="14"
          x2="40"
          y2="25"
          stroke={withBadge ? "#FFFFFF" : "#F97316"}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <circle
          cx="40"
          cy="12"
          r="5"
          fill={withBadge ? "#FFF7ED" : "#F97316"}
        />
        {/* Side ears */}
        <rect
          x="8"
          y="39"
          width="8"
          height="16"
          rx="4"
          fill={withBadge ? "#FED7AA" : "#F59E0B"}
        />
        <rect
          x="64"
          y="39"
          width="8"
          height="16"
          rx="4"
          fill={withBadge ? "#FED7AA" : "#F59E0B"}
        />
        {/* Head */}
        <rect
          x="14"
          y="25"
          width="52"
          height="42"
          rx="20"
          fill="#FFFFFF"
          stroke={withBadge ? "none" : "#FDBA74"}
          strokeWidth={withBadge ? 0 : 2}
        />
        {/* Visor */}
        <rect x="21" y="34" width="38" height="24" rx="12" fill="#0F172A" />
        {/* Friendly eyes */}
        <path
          d="M29 44.5C29.8 42.5 32.2 42.5 33 44.5"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M47 44.5C47.8 42.5 50.2 42.5 51 44.5"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* Warm smile */}
        <path
          d="M35.5 50.5C37.5 53 42.5 53 44.5 50.5"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
