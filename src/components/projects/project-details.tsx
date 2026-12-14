"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Check, ChevronDown, Plus, X } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { ASPECT_RATIOS } from "@/lib/aspect-ratios";
import { parseDay, toDay } from "@/lib/dates";
import { deliverableText, shootDatesText, type CrewMember, type Deliverable } from "@/lib/projects";
import { createClient } from "@/lib/supabase/client";
import { formatMoney } from "@/features/templates/engine/format";
import { Button } from "@/components/ui/button";
import { ViewAll } from "@/components/nia/view-all";
import { AspectRatio, RatioShape } from "@/components/nia/aspect-ratio";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/nia/lazy-calendar";
import { PersonTile, type RowPerson } from "@/components/nia/cast-crew-row";
import { ScrollRow } from "@/components/nia/scroll-row";

// The parts of a project's Details that need more than a line of text (Ika, 2026-10-23): shoot
// dates, deliverables, the budget, a number, and Crew & talent. Each saves on its own.

const quiet = "text-sm font-medium text-muted-foreground";
const fieldLook = "h-8 rounded-md border-transparent px-1.5 text-sm font-medium text-muted-foreground shadow-none hover:bg-muted/70 focus-visible:border-transparent md:text-sm";

export function ShootDatesField({
  start,
  end,
  readOnly,
  onSave,
}: {
  start: string | null;
  end: string | null;
  readOnly: boolean;
  onSave: (start: string | null, end: string | null) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const shown = shootDatesText(start, end) || "—";
  if (readOnly) return <span className={cn("block pt-1.5", quiet)}>{shown}</span>;
  const from = start ? parseDay(start) : undefined;
  const to = end ? parseDay(end) : undefined;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={`Shoot dates: ${start ? shown : "not set"}. Change`}
        className={cn("group flex w-full items-center justify-between gap-2 rounded-md px-1.5 py-1 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=open]:bg-muted", quiet)}
      >
        {shown}
        <CalendarDays aria-hidden className="size-4 shrink-0 opacity-0 transition-opacity duration-fast group-hover:opacity-100 group-data-[state=open]:opacity-100" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <Calendar
          mode="range"
          selected={{ from, to }}
          defaultMonth={from}
          onSelect={(range) => {
            // The first tap picks a single day; a second tap makes it a range.
            const a = range?.from ? toDay(range.from) : null;
            const b = range?.to ? toDay(range.to) : a;
            void onSave(a, b).catch(() => {});
          }}
        />
        <div className="flex items-center justify-between gap-2 border-t border-border px-1 pt-2">
          <span className="text-caption text-muted-foreground">Pick the first day, then the last.</span>
          {start && (
            <Button variant="ghost" size="sm" onClick={() => (setOpen(false), void onSave(null, null).catch(() => {}))}>
              Clear
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

// A deliverable's frame (Ika, 2026-12-14): every standard shape with its outline, and a large
// grey outline that reshapes to the one pointed at, so people see what 2.39:1 or 4:5 looks like
// before they pick it.
function FramePicker({ label, value, onChange }: { label: string; value: string | null; onChange: (frame: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState<string | null>(value);
  const chosen = ASPECT_RATIOS.find((a) => a.label === value) ?? null;
  const preview = ASPECT_RATIOS.find((a) => a.label === shown) ?? null;
  const options: { label: string | null; text: string; name: string; ratio: number | null }[] = [
    { label: null, text: "Any", name: "Any frame, no set shape", ratio: null },
    ...ASPECT_RATIOS.map((a) => ({ label: a.label, text: a.label, name: a.name, ratio: a.value })),
  ];
  const pick = (frame: string | null) => {
    onChange(frame);
    setOpen(false);
  };
  // Up and down move between shapes, like a menu.
  const move = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("[role=option]"));
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    items[Math.min(items.length - 1, Math.max(0, at + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
  };
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setShown(value);
      }}
    >
      <PopoverTrigger aria-label={label} className={cn(fieldLook, "flex shrink-0 items-center gap-1.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50")}>
        {chosen && <RatioShape ratio={chosen.value} className="size-4" />}
        {chosen?.label ?? "Any frame"}
        <ChevronDown aria-hidden className="size-3.5" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        // Opens on the chosen shape (scrolled into view), not the first row.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).querySelector<HTMLElement>("[role=option][aria-selected=true]")?.focus();
        }}
        className="flex max-h-[calc(100svh-6rem)] w-xl max-w-[calc(100vw-2rem)] flex-col gap-3 p-2 sm:flex-row"
      >
        <div className="flex w-full max-w-40 shrink-0 flex-col gap-2 self-center p-1 sm:w-56 sm:max-w-none sm:self-start">
          <AspectRatio ratio={preview?.value ?? 1} box={1}>
            {!preview && <span className="absolute inset-0 flex items-center justify-center text-small text-muted-foreground">Any frame</span>}
          </AspectRatio>
          <p className="text-small text-muted-foreground">
            <span className="font-semibold text-foreground">{preview?.label ?? "Any frame"}</span> · {preview?.name ?? "No set shape"}
          </p>
        </div>
        <div role="listbox" aria-label={label} onKeyDown={move} onMouseLeave={() => setShown(value)} className="flex max-h-72 min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
          {options.map((o) => (
            <button
              key={o.label ?? "any"}
              type="button"
              role="option"
              aria-selected={o.label === value}
              onClick={() => pick(o.label)}
              // Moving the pointer, not the list scrolling under it, changes the preview.
              onPointerMove={() => shown !== o.label && setShown(o.label)}
              onFocus={() => setShown(o.label)}
              className={cn("flex items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted", o.label === value && "bg-muted")}
            >
              {o.ratio ? <RatioShape ratio={o.ratio} /> : <span aria-hidden className="size-5 shrink-0" />}
              <span className="w-12 shrink-0 font-semibold whitespace-nowrap text-foreground tabular-nums">{o.text}</span>
              <span className="min-w-0 truncate text-muted-foreground">{o.name}</span>
              {o.label === value && <Check aria-hidden className="ml-auto size-4 shrink-0 text-nia-blue" />}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function DeliverablesField({ value, readOnly, onSave }: { value: Deliverable[]; readOnly: boolean; onSave: (next: Deliverable[]) => Promise<void> }) {
  const [rows, setRows] = useState(value);
  const [seen, setSeen] = useState(value);
  // A change from elsewhere replaces what's shown.
  if (value !== seen) {
    setSeen(value);
    setRows(value);
  }
  if (readOnly) {
    return value.length ? (
      <ul className={cn("flex flex-col gap-1 pt-1.5", quiet)}>
        {value.map((d, i) => (
          <li key={i}>{deliverableText(d)}</li>
        ))}
      </ul>
    ) : (
      <span className={cn("block pt-1.5", quiet)}>—</span>
    );
  }
  const commit = (next: Deliverable[]) => {
    const clean = next.filter((d) => d.what.trim()).map((d) => ({ ...d, what: d.what.trim().slice(0, 80), count: Math.min(999, Math.max(1, Math.round(d.count) || 1)) }));
    if (JSON.stringify(clean) !== JSON.stringify(value)) void onSave(clean).catch(() => {});
  };
  const set = (i: number, patch: Partial<Deliverable>, save = false) => {
    const next = rows.map((d, j) => (j === i ? { ...d, ...patch } : d));
    setRows(next);
    if (save) commit(next);
  };
  return (
    <div className="flex flex-col gap-1">
      {rows.map((d, i) => (
        <div key={i} className="flex items-center gap-1">
          <Input
            aria-label={`Deliverable ${i + 1}: how many`}
            inputMode="numeric"
            value={String(d.count)}
            onChange={(e) => set(i, { count: Number(e.target.value.replace(/\D/g, "")) || 0 })}
            onBlur={() => commit(rows)}
            className={cn(fieldLook, "w-11 text-right tabular-nums")}
          />
          <span aria-hidden className={quiet}>×</span>
          <Input
            aria-label={`Deliverable ${i + 1}: what`}
            value={d.what}
            maxLength={80}
            placeholder="e.g. 15s cutdown"
            onChange={(e) => set(i, { what: e.target.value })}
            onBlur={() => commit(rows)}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            className={cn(fieldLook, "min-w-0 flex-1")}
          />
          <FramePicker label={`Deliverable ${i + 1}: frame`} value={d.frame} onChange={(frame) => set(i, { frame }, true)} />
          <Button variant="ghost" size="icon-xs" aria-label={`Remove deliverable ${i + 1}`} onClick={() => commit(rows.filter((_, j) => j !== i))}>
            <X aria-hidden />
          </Button>
        </div>
      ))}
      <Button variant="ghost" size="compact" className="w-fit text-muted-foreground" onClick={() => setRows([...rows, { what: "", count: 1, frame: null }])}>
        <Plus aria-hidden /> Add a deliverable
      </Button>
    </div>
  );
}

// The Invoice's currencies, so a project and its documents agree.
const CURRENCIES = ["USD", "EUR", "GBP", "ZAR", "CAD", "AUD"] as const;

/** The budget: only the owner and editors load or see it (its own table, project_budgets). */
export function BudgetField({ projectId, onSaved }: { projectId: string; onSaved: () => void }) {
  const [loaded, setLoaded] = useState(false);
  const [amount, setAmount] = useState("");
  const [saved, setSaved] = useState<{ amount: number; currency: string } | null>(null);
  const [currency, setCurrency] = useState<string>("USD");
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let live = true;
    void createClient()
      .from("project_budgets")
      .select("amount, currency")
      .eq("project_id", projectId)
      .maybeSingle()
      .then(({ data }) => {
        if (!live) return;
        if (data) {
          setSaved({ amount: Number(data.amount), currency: data.currency });
          setAmount(String(Number(data.amount)));
          setCurrency(data.currency);
        }
        setLoaded(true);
      });
    return () => {
      live = false;
    };
  }, [projectId]);

  const save = async (nextAmount: string, nextCurrency: string) => {
    const value = Math.round(Number(nextAmount.replace(/[^0-9.]/g, "")) * 100) / 100;
    if (!nextAmount.trim()) return;
    if (!Number.isFinite(value)) return void toast.error("Type the budget as a number, like 25000.");
    if (saved && saved.amount === value && saved.currency === nextCurrency) return;
    const { error } = await createClient().from("project_budgets").upsert({ project_id: projectId, amount: value, currency: nextCurrency });
    if (error) return void toast.error(`Couldn't save the budget: ${error.message}`);
    setSaved({ amount: value, currency: nextCurrency });
    onSaved();
  };

  if (!loaded) return <span className={cn("block pt-1.5", quiet)}>…</span>;
  if (!editing && saved) {
    return (
      <button type="button" onClick={() => setEditing(true)} className={cn("rounded-md px-1.5 py-1 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50", quiet)}>
        {formatMoney(saved.amount, saved.currency)}
      </button>
    );
  }
  return (
    <div className="flex items-center gap-1">
      <Select
        value={currency}
        onValueChange={(c) => {
          setCurrency(c);
          void save(amount, c);
        }}
      >
        <SelectTrigger aria-label="Budget currency" className={cn(fieldLook, "w-auto")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {CURRENCIES.map((c) => (
            <SelectItem key={c} value={c}>
              {c}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input
        aria-label="Budget amount"
        inputMode="decimal"
        autoFocus={editing}
        value={amount}
        placeholder="—"
        onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, ""))}
        onBlur={() => {
          setEditing(false);
          void save(amount, currency);
        }}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        className={cn(fieldLook, "w-32 tabular-nums")}
      />
      <span className="text-caption text-muted-foreground">Only you and editors see this.</span>
    </div>
  );
}

// Crew & talent: the people on the production as a round row (CastCrewRow); they're added and
// changed in the project's Cast & crew directory, which keeps this list in step.
// People linked to a Nia account show their profile photo (2026-11-28), loaded when the row opens;
// everyone else keeps their initials.
export function CrewSection({ crew, canEdit, directoryHref }: { crew: CrewMember[]; canEdit: boolean; directoryHref: string }) {
  const [photos, setPhotos] = useState<Map<string, string>>(new Map());
  const userIds = [...new Set(crew.flatMap((c) => (c.userId ? [c.userId] : [])))].sort().join(",");
  useEffect(() => {
    if (!userIds) return;
    let live = true;
    void createClient()
      .rpc("crew_photos", { user_ids: userIds.split(",") })
      .then(({ data }) => {
        if (live) setPhotos(new Map(((data ?? []) as { id: string; avatar_url: string | null }[]).flatMap((p) => (p.avatar_url ? [[p.id, p.avatar_url] as const] : []))));
      });
    return () => {
      live = false;
    };
  }, [userIds]);
  const people: RowPerson[] = crew.map((c, i) => ({ key: `${i}-${c.name}`, name: c.name, role: c.role, href: directoryHref, photo: c.userId ? photos.get(c.userId) : null }));
  return (
    <section aria-labelledby="crew" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="crew" className="text-subtitle font-semibold text-foreground">
          Crew &amp; talent {people.length > 0 && <span className="text-micro font-normal text-muted-foreground">{people.length}</span>}
        </h2>
        {(people.length > 0 || canEdit) && (
          <ViewAll href={directoryHref}>{canEdit ? "Manage cast & crew" : "Open cast & crew"}</ViewAll>
        )}
      </div>
      {people.length === 0 ? (
        <p className="text-sm text-muted-foreground">{canEdit ? "Add the people on this production in Cast & crew." : "No one added yet."}</p>
      ) : (
        <ScrollRow label="Crew & talent">
          {people.map((p) => (
            <li key={p.key} className="w-24 flex-none snap-start sm:w-28">
              <PersonTile person={p} small />
            </li>
          ))}
        </ScrollRow>
      )}
    </section>
  );
}
