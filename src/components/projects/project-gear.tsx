"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Aperture,
  BatteryCharging,
  Box,
  Camera,
  Clapperboard,
  Drone,
  HardDrive,
  Lightbulb,
  Mic,
  Minus,
  Monitor,
  Move3d,
  Package,
  Plug,
  Plus,
  RadioTower,
  Wind,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/nia/empty-state";
import { byDepartment, type GearEntry } from "@/features/gear/list";
import { removeGear, setGearQuantity } from "@/features/gear/mutations";
import { AddGearDialog } from "./add-gear-dialog";

// A project's gear list, kept basic for now (Ika, 2026-12-14: "just a catalogue list of gear in
// our database, by category; the team can add and remove"). Lines grouped by department, each
// with its category, a quantity and Remove. Status, rental details, the side panel and pictures
// wait (docs/GEAR_SPEC.md); each line shows its department's icon.

export const DEPARTMENT_ICONS: Record<string, LucideIcon> = {
  Cameras: Camera,
  Lenses: Aperture,
  "Camera accessories": BatteryCharging,
  "Camera support": Move3d,
  "Monitors & video": Monitor,
  Lighting: Lightbulb,
  Grip: Wrench,
  "Power & distribution": Plug,
  Audio: Mic,
  "Media & DIT": HardDrive,
  "Live production": RadioTower,
  "Atmospherics & SFX": Wind,
  Expendables: Package,
  "Production & unit": Clapperboard,
  "Drones & vehicles": Drone,
};
export const departmentIcon = (department: string) => DEPARTMENT_ICONS[department] ?? Box;

export function ProjectGear({ projectId, entries, canEdit }: { projectId: string; entries: GearEntry[]; canEdit: boolean }) {
  const router = useRouter();
  const [lines, setLines] = useState(entries);
  const [adding, setAdding] = useState(false);
  // Fresh lines from the server (after an add or remove) replace what's shown.
  const [from, setFrom] = useState(entries);
  if (from !== entries) {
    setFrom(entries);
    setLines(entries);
  }

  const change = (id: string, patch: Partial<GearEntry>) => setLines((list) => list.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  const quantity = async (line: GearEntry, n: number) => {
    change(line.id, { quantity: n });
    try {
      await setGearQuantity(line.id, n);
    } catch (e) {
      change(line.id, { quantity: line.quantity });
      toast.error(e instanceof Error ? e.message : "Couldn't change the quantity.");
    }
  };

  const remove = async (line: GearEntry) => {
    setLines((list) => list.filter((l) => l.id !== line.id));
    try {
      await removeGear(line.id);
      router.refresh();
    } catch (e) {
      setLines((list) => [...list, line]);
      toast.error(e instanceof Error ? e.message : "Couldn't remove it.");
    }
  };

  const pieces = lines.reduce((n, l) => n + l.quantity, 0);
  const groups = byDepartment(lines);

  return (
    <section aria-labelledby="project-gear" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="project-gear" className="text-subtitle font-semibold text-foreground">
          Gear{" "}
          {lines.length > 0 && (
            <span className="text-small font-normal text-muted-foreground">
              {lines.length} {lines.length === 1 ? "item" : "items"} · {pieces} {pieces === 1 ? "piece" : "pieces"}
            </span>
          )}
        </h2>
        {canEdit && lines.length > 0 && (
          <Button type="button" variant="secondary" onClick={() => setAdding(true)}>
            <Plus aria-hidden data-icon="inline-start" />
            Add gear
          </Button>
        )}
      </div>

      {lines.length === 0 ? (
        <EmptyState
          icon={Package}
          message="No gear on this production yet."
          action={
            canEdit ? (
              <Button type="button" variant="secondary" onClick={() => setAdding(true)}>
                <Plus aria-hidden data-icon="inline-start" />
                Add gear
              </Button>
            ) : undefined
          }
        />
      ) : (
        groups.map((g) => {
          const Icon = departmentIcon(g.department);
          const sorted = g.lines.toSorted((a, b) => (a.category ?? "").localeCompare(b.category ?? "") || a.name.localeCompare(b.name));
          return (
            <section key={g.department} aria-label={g.department} className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                {g.department} <span className="font-normal text-muted-foreground">{g.lines.length}</span>
              </h3>
              <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border">
                {sorted.map((line) => (
                  <li key={line.id} className="flex items-center gap-3 px-4 py-3">
                    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
                      <Icon className="size-4.5" strokeWidth={1.75} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-semibold text-foreground">{line.name}</span>
                      <span className="truncate text-caption text-muted-foreground">{[line.brand, line.category].filter(Boolean).join(" · ") || g.department}</span>
                    </span>
                    {canEdit ? (
                      <>
                        <span role="group" aria-label={`How many ${line.name}`} className="flex items-center gap-1">
                          <Button type="button" variant="ghost" size="icon-sm" aria-label="One fewer" disabled={line.quantity <= 1} onClick={() => quantity(line, line.quantity - 1)}>
                            <Minus aria-hidden />
                          </Button>
                          <output aria-live="polite" className="w-6 text-center text-sm font-semibold tabular-nums text-foreground">
                            {line.quantity}
                          </output>
                          <Button type="button" variant="ghost" size="icon-sm" aria-label="One more" disabled={line.quantity >= 999} onClick={() => quantity(line, line.quantity + 1)}>
                            <Plus aria-hidden />
                          </Button>
                        </span>
                        <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${line.name}`} onClick={() => remove(line)}>
                          <X aria-hidden />
                        </Button>
                      </>
                    ) : (
                      <span className="text-sm text-muted-foreground tabular-nums">×{line.quantity}</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}

      {canEdit && <AddGearDialog projectId={projectId} open={adding} onOpenChange={setAdding} onAdded={() => router.refresh()} />}
    </section>
  );
}
