"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ChipRow, FilterChip, SearchField } from "@/components/nia/filter-bar";
import { GEAR_DEPARTMENTS, type CatalogItem } from "@/features/gear/catalog";
import { addGear, type GearPick } from "@/features/gear/mutations";
import { catalogDepartment, findGear, type KitMatch } from "@/features/gear/search";

// Add gear (basic, Ika 2026-12-14): Nia's catalogue by department and category, or search it (the
// team's own kit first). Add puts one on the project; adding it again raises its quantity.
// Something not listed goes in by its name (its department worked out from the words).

type Row = { key: string; name: string; caption: string; pick: GearPick };

const fromCatalog = (c: CatalogItem): Row => ({
  key: `c:${c.id}`,
  name: c.name,
  caption: [c.brand, c.variants].filter(Boolean).join(" · ") || c.category,
  pick: { name: c.name, quantity: 1, catalog: c },
});
const fromKit = (k: KitMatch): Row => ({ key: `k:${k.gearId}`, name: k.name, caption: [k.brand, "Your kit"].filter(Boolean).join(" · "), pick: { name: k.name, quantity: 1, gearId: k.gearId } });

const BROWSE = GEAR_DEPARTMENTS.filter((d) => d !== "Other");

export function AddGearDialog({ projectId, open, onOpenChange, onAdded }: { projectId: string; open: boolean; onOpenChange: (open: boolean) => void; onAdded: () => void }) {
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState(BROWSE[0]);
  const [browse, setBrowse] = useState<Record<string, CatalogItem[]>>({});
  const [found, setFound] = useState<{ q: string; rows: Row[] } | null>(null);
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const asked = useRef(0);
  const searching = query.trim().length >= 2;

  // A department's items, read once on first look.
  useEffect(() => {
    if (!open || searching || browse[department]) return;
    let live = true;
    catalogDepartment(department).then((items) => live && setBrowse((b) => ({ ...b, [department]: items })));
    return () => {
      live = false;
    };
  }, [open, searching, department, browse]);

  // Search as they type, a moment after the last key.
  useEffect(() => {
    if (!searching) return;
    const n = ++asked.current;
    const q = query.trim();
    const t = setTimeout(async () => {
      const { kit, catalog } = await findGear(projectId, q, 20);
      if (n === asked.current) setFound({ q, rows: [...kit.map(fromKit), ...catalog.map(fromCatalog)] });
    }, 200);
    return () => clearTimeout(t);
  }, [query, searching, projectId]);

  const add = async (row: Row) => {
    setBusy(row.key);
    try {
      const { raised } = await addGear(projectId, [row.pick]);
      setAdded((s) => new Set(s).add(row.key));
      toast.success(raised.length ? `One more ${row.name}` : `Added ${row.name}`);
      onAdded();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add it.");
    } finally {
      setBusy(null);
    }
  };

  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      setQuery("");
      setFound(null);
      setAdded(new Set());
    }
  };

  const items = browse[department];
  const categories = items ? [...new Set(items.map((i) => i.category))] : [];
  const typed = query.trim();
  const own: Row = { key: `t:${typed.toLowerCase()}`, name: typed, caption: "Not in the catalogue: add it by name", pick: { name: typed, quantity: 1 } };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="flex max-h-[calc(100svh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <div className="flex flex-col gap-4 p-6 pb-4">
          <DialogTitle className="text-h3 font-bold">Add gear</DialogTitle>
          <DialogDescription className="sr-only">Search Nia&rsquo;s gear catalogue or browse it by department, then add items to this production.</DialogDescription>
          <SearchField label="Search gear" placeholder="Search cameras, lenses, lights…" value={query} onChange={(e) => setQuery(e.target.value)} autoFocus />
          {!searching && (
            <ChipRow>
              {BROWSE.map((d) => (
                <FilterChip key={d} on={d === department} onClick={() => setDepartment(d)}>
                  {d}
                </FilterChip>
              ))}
            </ChipRow>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
          {searching ? (
            <ul className="flex flex-col divide-y divide-border">
              {(found?.q === typed ? found.rows : []).map((row) => (
                <Line key={row.key} row={row} added={added.has(row.key)} busy={busy === row.key} onAdd={add} />
              ))}
              {found?.q === typed && found.rows.length === 0 && <li className="py-3 text-small text-muted-foreground">Nothing in the catalogue matches.</li>}
              <Line row={own} added={added.has(own.key)} busy={busy === own.key} onAdd={add} />
            </ul>
          ) : !items ? (
            <p className="py-3 text-small text-muted-foreground">Loading…</p>
          ) : (
            categories.map((category) => (
              <section key={category} aria-label={category} className="mt-2 first:mt-0">
                <h3 className="pt-3 pb-1 text-small font-semibold text-muted-foreground">{category}</h3>
                <ul className="flex flex-col divide-y divide-border">
                  {items
                    .filter((i) => i.category === category)
                    .map((i) => {
                      const row = fromCatalog(i);
                      return <Line key={row.key} row={row} added={added.has(row.key)} busy={busy === row.key} onAdd={add} />;
                    })}
                </ul>
              </section>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Line({ row, added, busy, onAdd }: { row: Row; added: boolean; busy: boolean; onAdd: (row: Row) => void }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium text-foreground">{row.name}</span>
        <span className="truncate text-caption text-muted-foreground">{row.caption}</span>
      </span>
      <Button type="button" variant={added ? "ghost" : "secondary"} size="compact" disabled={busy} onClick={() => onAdd(row)} aria-label={added ? `Add another ${row.name}` : `Add ${row.name}`}>
        {added ? <Check aria-hidden data-icon="inline-start" /> : <Plus aria-hidden data-icon="inline-start" />}
        {added ? "Added" : "Add"}
      </Button>
    </li>
  );
}
