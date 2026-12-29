"use client";

import { useState, useSyncExternalStore } from "react";
import { Car, Bike, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/ui/Modal";
import { VehicleSelector } from "@/components/marketplace/VehicleSelector";
import {
  clearSelectedVehicle,
  getSelectedVehicleSnapshot,
  subscribeVehicle,
  vehicleLabel,
} from "@/lib/vehicleSelection";

/**
 * Compact "your vehicle" bar used across the storefront. Opens the full
 * cascading picker in a sheet and stays in sync with every other surface.
 */
export function VehicleBar({ className, tone = "card" }) {
  const vehicle = useSyncExternalStore(
    subscribeVehicle,
    getSelectedVehicleSnapshot,
    () => null,
  );
  const [open, setOpen] = useState(false);

  const label = vehicleLabel(vehicle);
  const VehicleIcon = vehicle?.vehicleType === "bike" ? Bike : Car;

  return (
    <>
      <div
        className={cn(
          "flex items-center gap-3 rounded-2xl border px-3.5 py-3",
          tone === "hero"
            ? "border-[color-mix(in_srgb,var(--on-primary)_22%,transparent)] bg-[color-mix(in_srgb,var(--surface-card)_94%,transparent)]"
            : "border-[var(--border)] bg-[var(--surface-card)]",
          className,
        )}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-soft)] text-[var(--primary-dark)]">
          <VehicleIcon size={19} aria-hidden="true" />
        </span>

        <button
          type="button"
          onClick={() => setOpen(true)}
          className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {vehicle ? "Shopping for" : "Fit my vehicle"}
          </span>
          <span className="block truncate text-sm font-semibold text-[var(--foreground)]">
            {vehicle ? label : "Select make, model & year"}
          </span>
        </button>

        {vehicle ? (
          <button
            type="button"
            onClick={() => clearSelectedVehicle()}
            aria-label="Clear selected vehicle"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-soft)] hover:text-[var(--foreground)]"
          >
            <X size={16} aria-hidden="true" />
          </button>
        ) : (
          <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-[var(--text-muted)]" />
        )}
      </div>

      <Modal isOpen={open} onClose={() => setOpen(false)} title="Select your vehicle">
        <p className="mb-4 text-sm text-[var(--text-muted)]">
          We use your vehicle to check part compatibility and keep recommendations relevant.
        </p>
        <VehicleSelector
          initialVehicle={vehicle}
          onVehicleChange={(next) => {
            if (next) setOpen(false);
          }}
        />
      </Modal>
    </>
  );
}
