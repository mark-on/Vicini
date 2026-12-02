"use client";

import React, { useEffect } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ButtonVariant =
  | "primary"
  | "orange"
  | "lavender"
  | "soft"
  | "danger"
  | "ghost";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "md" | "lg";
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[#1B5E4A] text-white hover:bg-[#144939] active:bg-[#0F382C] border border-transparent shadow-sm",
  orange:
    "bg-[#C8470B] text-white hover:bg-[#AD3B08] active:bg-[#933106] border border-transparent shadow-sm",
  lavender:
    "bg-[#E7E1FC] text-[#2E1065] hover:bg-[#D9CFF9] active:bg-[#CBBDF7] border border-[#C4B5FD]",
  soft:
    "bg-white text-[#1A1A1A] hover:bg-[#F3F1EA] active:bg-[#E7E4DA] border-2 border-[#CFCBC0]",
  danger:
    "bg-[#B91C1C] text-white hover:bg-[#991B1B] active:bg-[#7F1D1D] border border-transparent shadow-sm",
  ghost:
    "bg-transparent text-[#1B5E4A] hover:bg-[#E6F6EC] border border-transparent",
};

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className = "",
  type = "button",
  disabled,
  children,
  ...rest
}: ButtonProps) {
  const sizeClass =
    size === "lg"
      ? "min-h-[56px] px-6 py-3.5 text-[20px]"
      : "min-h-[48px] px-5 py-2.5 text-[18px]";

  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2.5 rounded-2xl font-bold transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${sizeClass} ${VARIANT_CLASSES[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

type CardTone = "white" | "sage" | "peach" | "lavender" | "sky" | "rose";

const CARD_TONE_CLASSES: Record<CardTone, string> = {
  white: "bg-white border-[#E4E0D5]",
  sage: "bg-[#E6F6EC] border-[#B6E5C6]",
  peach: "bg-[#FFF4E0] border-[#F8D7A0]",
  lavender: "bg-[#EFEAFE] border-[#D0C0FA]",
  sky: "bg-[#E6F2FE] border-[#B5D6FA]",
  rose: "bg-[#FEECEB] border-[#F9C2BF]",
};

interface CardProps {
  tone?: CardTone;
  className?: string;
  children: React.ReactNode;
}

export function Card({ tone = "white", className = "", children }: CardProps) {
  return (
    <div
      className={`rounded-3xl border p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)] ${CARD_TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </div>
  );
}

interface BadgeProps {
  tone?: "sage" | "peach" | "lavender" | "sky" | "rose" | "neutral";
  className?: string;
  children: React.ReactNode;
}

const BADGE_CLASSES: Record<NonNullable<BadgeProps["tone"]>, string> = {
  sage: "bg-[#DDF3E4] text-[#14532D] border-[#A7E3BC]",
  peach: "bg-[#FFECC8] text-[#7C2D12] border-[#F5C573]",
  lavender: "bg-[#E7E0FD] text-[#3B0764] border-[#C5B2FA]",
  sky: "bg-[#DCECFD] text-[#1E3A8A] border-[#9EC7F8]",
  rose: "bg-[#FDE0DE] text-[#7F1D1D] border-[#F5AFA9]",
  neutral: "bg-[#F1EFE9] text-[#292524] border-[#D6D2C7]",
};

export function Badge({
  tone = "neutral",
  className = "",
  children,
}: BadgeProps) {
  return (
    <span
      className={`inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full border px-3 min-[380px]:px-3.5 py-1 text-[14px] min-[380px]:text-[16px] font-semibold leading-snug whitespace-normal break-words ${BADGE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function DemoLabel({
  text = "Dato demo",
  className = "",
}: {
  text?: string;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-2xl border border-[#D97706] bg-[#FEF3C7] px-3 py-1 text-[13px] min-[380px]:text-[15px] font-bold leading-snug text-[#78350F] whitespace-normal [overflow-wrap:anywhere] text-left ${className}`}
    >
      <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0">{text}</span>
    </span>
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  badgeCount?: number;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex w-full min-w-0 items-center gap-1 min-[380px]:gap-2 rounded-2xl border border-[#DFDBD0] bg-[#F2F0E9] p-1 min-[380px]:p-1.5"
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(opt.value)}
            className={`flex min-h-[48px] min-w-0 flex-1 items-center justify-center gap-1 min-[380px]:gap-1.5 overflow-hidden rounded-xl px-1.5 min-[380px]:px-3 py-2 text-[14px] min-[380px]:text-[16px] sm:text-[17px] font-bold transition-colors cursor-pointer ${
              selected
                ? "bg-[#C9F0BA] text-[#14532D] shadow-sm ring-1 ring-[#86D972]"
                : "text-[#292524] hover:bg-white/70"
            }`}
          >
            {opt.icon ? <span className="shrink-0">{opt.icon}</span> : null}
            <span className="truncate">{opt.label}</span>
            {opt.badgeCount !== undefined && opt.badgeCount > 0 ? (
              <span className="inline-flex min-w-[22px] shrink-0 items-center justify-center rounded-full bg-[#B91C1C] px-1.5 py-0.5 text-[13px] min-[380px]:text-[15px] font-bold text-white">
                {opt.badgeCount}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: "primary" | "orange" | "danger";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Conferma",
  cancelLabel = "Torna indietro",
  confirmVariant = "primary",
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-3xl border border-[#DFDBD0] bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2
            id="confirm-dialog-title"
            className="text-[22px] font-extrabold text-[#0F172A]"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Chiudi finestra"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F3F1EA] text-[#1A1A1A] hover:bg-[#E7E4DA] cursor-pointer"
          >
            <X className="h-6 w-6" />
          </button>
        </div>
        <p className="mt-3 text-[18px] leading-relaxed text-[#292524]">
          {description}
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row-reverse">
          <Button
            variant={confirmVariant}
            fullWidth
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? "Attendere..." : confirmLabel}
          </Button>
          <Button
            variant="soft"
            fullWidth
            disabled={busy}
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border-2 border-[#FCA5A5] bg-[#FEF2F2] p-4 text-[#7F1D1D]"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
        <p className="text-[18px] font-semibold">{message}</p>
      </div>
      {onRetry ? (
        <div>
          <Button variant="soft" onClick={onRetry}>
            Riprova
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function SuccessBanner({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-2xl border-2 border-[#86EFAC] bg-[#F0FDF4] p-4 text-[#14532D]"
    >
      <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
      <p className="text-[18px] font-semibold">{message}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card tone="white" className="text-center py-8">
      <h3 className="text-[21px] font-bold text-[#0F172A]">{title}</h3>
      <p className="mt-2 text-[18px] text-[#44403C]">{description}</p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </Card>
  );
}

export function LoadingCard({ label = "Caricamento in corso..." }: { label?: string }) {
  return (
    <Card tone="white" className="animate-pulse">
      <div className="h-6 w-2/3 rounded-lg bg-[#E7E4DA]" />
      <div className="mt-3 h-5 w-full rounded-lg bg-[#F1EFE9]" />
      <div className="mt-2 h-5 w-4/5 rounded-lg bg-[#F1EFE9]" />
      <p className="sr-only">{label}</p>
    </Card>
  );
}

interface ToggleSwitchProps {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}

export function ToggleSwitch({
  id,
  label,
  description,
  checked,
  disabled = false,
  onChange,
}: ToggleSwitchProps) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#E4E0D5] bg-white p-4">
      <div className="min-w-0">
        <label
          htmlFor={id}
          className="block text-[18px] font-bold text-[#0F172A] cursor-pointer"
        >
          {label}
        </label>
        {description ? (
          <p className="mt-1 text-[16px] leading-snug text-[#44403C]">
            {description}
          </p>
        ) : null}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-10 w-[64px] shrink-0 items-center rounded-full border-2 transition-colors cursor-pointer disabled:opacity-50 ${
          checked
            ? "border-[#14532D] bg-[#1B5E4A]"
            : "border-[#9CA3AF] bg-[#E5E7EB]"
        }`}
      >
        <span className="sr-only">{label}</span>
        <span
          className={`inline-block h-7 w-7 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-7" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}
