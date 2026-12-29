"use client";

import { BadgeCheck, RotateCcw, ShieldCheck, Truck } from "lucide-react";

const ITEMS = [
  { icon: BadgeCheck, title: "Genuine parts", text: "Sourced from trusted brands" },
  { icon: Truck, title: "Fast delivery", text: "Doorstep across India" },
  { icon: RotateCcw, title: "Easy returns", text: "7-day replacement support" },
  { icon: ShieldCheck, title: "Fitment help", text: "Check compatibility first" },
];

/** Small trust row used on the store home and checkout. */
export function TrustStrip({ className = "" }) {
  return (
    <div className={`grid grid-cols-2 gap-2 sm:grid-cols-4 ${className}`}>
      {ITEMS.map(({ icon: Icon, title, text }) => (
        <div
          key={title}
          className="flex items-start gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-card)] p-3"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-soft)] text-[var(--primary-dark)]">
            <Icon size={16} aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-semibold text-[var(--foreground)]">{title}</span>
            <span className="mt-0.5 block text-[10px] leading-snug text-[var(--text-muted)]">{text}</span>
          </span>
        </div>
      ))}
    </div>
  );
}
