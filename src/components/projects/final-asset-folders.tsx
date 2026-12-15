"use client";

import { useEffect, useState } from "react";
import { Check, FolderInput, MoreHorizontal, Plus } from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import type { ProjectFile } from "@/lib/projects-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ChipRow, FilterChip } from "@/components/nia/filter-bar";

// Folders for a project's final assets (Ika, 2026-12-14: "organise final assets into folders like
// references"): their own folders (Selects, Retouched, Social cuts…), kept apart from References'
// (scope 'final' in project_reference_folders, each file's final_folder_id;
// 20261216000000_final_asset_folders.sql). Chips pick a folder; editors make, rename, reorder and
// remove folders, and move a final asset in from its tile. Until the migration runs the chips stay
// hidden. No counts on the chips: the shared gallery shows the numbers.

export type FinalFolder = { id: string; name: string; position: number | null };
type View = "all" | string;

const db = () => createClient();
const last = Number.MAX_SAFE_INTEGER;
const sorted = (list: FinalFolder[]) => list.toSorted((a, b) => (a.position ?? last) - (b.position ?? last) || a.name.localeCompare(b.name));

export function useFinalFolders(projectId: string, finals: ProjectFile[], canEdit: boolean) {
  const [folders, setFolders] = useState<FinalFolder[] | null>(null);
  const [on, setOn] = useState(false);
  // Where each final asset sits, starting from the server's answer; moves show at once.
  const [placed, setPlaced] = useState<Map<string, string | null>>(new Map());
  const [chosen, setChosen] = useState<View>("all");
  const [naming, setNaming] = useState<{ folder: FinalFolder | null } | null>(null);

  // Looked up only when there are final assets to sort.
  const any = finals.length > 0;
  useEffect(() => {
    if (!any) return;
    let live = true;
    void db()
      .from("project_reference_folders")
      .select("id, name, position")
      .eq("project_id", projectId)
      .eq("scope", "final")
      .is("deleted_at", null)
      .then(({ data, error }) => {
        if (!live) return;
        // An error here means the migration hasn't run: folders stay hidden.
        setOn(!error);
        setFolders(error ? [] : sorted(data as FinalFolder[]));
      });
    return () => {
      live = false;
    };
  }, [projectId, any]);

  const known = new Set((folders ?? []).map((f) => f.id));
  const folderOf = (file: ProjectFile) => {
    const f = placed.has(file.id) ? placed.get(file.id)! : (file.finalFolderId ?? null);
    return f && known.has(f) ? f : null;
  };
  // A folder removed elsewhere shows All.
  const view: View = chosen !== "all" && !known.has(chosen) ? "all" : chosen;
  const shown = view === "all" ? finals : finals.filter((f) => folderOf(f) === view);
  const current = folders?.find((f) => f.id === view) ?? null;

  const moveTo = async (file: ProjectFile, folder: string | null) => {
    const before = folderOf(file);
    if (before === folder) return;
    setPlaced((was) => new Map(was).set(file.id, folder));
    const { error } = await db().from("project_files").update({ final_folder_id: folder }).eq("id", file.id);
    if (error) {
      setPlaced((was) => new Map(was).set(file.id, before));
      return void toast.error(`Couldn't move ${file.name}: ${error.message}`);
    }
    const name = folders?.find((f) => f.id === folder)?.name;
    toast.success(name ? `Moved to ${name}` : "Taken out of its folder", {
      action: { label: "Undo", onClick: () => void moveTo(file, before) },
    });
  };

  const save = async (name: string) => {
    const clean = name.trim().slice(0, 60);
    if (!clean) return false;
    if (naming?.folder) {
      const id = naming.folder.id;
      const { error } = await db().from("project_reference_folders").update({ name: clean, updated_at: new Date().toISOString() }).eq("id", id);
      if (error) return void toast.error(error.code === "23505" ? `There's already a folder called ${clean}.` : `Couldn't rename it: ${error.message}`), false;
      setFolders((was) => was?.map((f) => (f.id === id ? { ...f, name: clean } : f)) ?? was);
      return true;
    }
    const { data, error } = await db()
      .from("project_reference_folders")
      .insert({ project_id: projectId, name: clean, position: folders?.length ?? 0, scope: "final" })
      .select("id, name, position")
      .single();
    if (error) return void toast.error(error.code === "23505" ? `There's already a folder called ${clean}.` : `Couldn't make the folder: ${error.message}`), false;
    setFolders((was) => [...(was ?? []), data as FinalFolder]);
    setChosen((data as FinalFolder).id);
    return true;
  };

  const shift = async (folder: FinalFolder, by: -1 | 1) => {
    const list = [...(folders ?? [])];
    const at = list.findIndex((f) => f.id === folder.id);
    const to = at + by;
    if (at < 0 || to < 0 || to >= list.length) return;
    [list[at], list[to]] = [list[to], list[at]];
    const before = folders;
    setFolders(list.map((f, position) => ({ ...f, position })));
    const results = await Promise.all(list.map((f, position) => db().from("project_reference_folders").update({ position }).eq("id", f.id)));
    if (results.some((r) => r.error)) {
      setFolders(before);
      toast.error("Couldn't change the order. Try again.");
    }
  };

  const remove = async (folder: FinalFolder) => {
    const { error } = await db().rpc("remove_reference_folder", { folder_id: folder.id });
    if (error) return void toast.error(`Couldn't remove ${folder.name}: ${error.message}`);
    setPlaced((was) => new Map([...was].map(([id, f]) => [id, f === folder.id ? null : f] as const)));
    setFolders((was) => was?.filter((f) => f.id !== folder.id) ?? was);
    setChosen("all");
    toast.success(`${folder.name} removed. Its final assets are still here.`);
  };

  // The chips: All, each folder, New folder; the chosen folder's options beside it.
  const chips =
    on && (canEdit || (folders?.length ?? 0) > 0) ? (
      <ChipRow aria-label="Folders">
        <FilterChip on={view === "all"} onClick={() => setChosen("all")}>
          All
        </FilterChip>
        {(folders ?? []).map((f) => (
          <FilterChip key={f.id} on={view === f.id} onClick={() => setChosen(f.id)}>
            {f.name}
          </FilterChip>
        ))}
        {canEdit && current && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={`${current.name}: options`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onSelect={() => setNaming({ folder: current })}>Rename</DropdownMenuItem>
              <DropdownMenuItem disabled={folders?.[0]?.id === current.id} onSelect={() => void shift(current, -1)}>
                Move earlier
              </DropdownMenuItem>
              <DropdownMenuItem disabled={folders?.at(-1)?.id === current.id} onSelect={() => void shift(current, 1)}>
                Move later
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => void remove(current)}>
                Remove folder
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {canEdit && (
          <Button variant="ghost" size="compact" className="text-muted-foreground" onClick={() => setNaming({ folder: null })}>
            <Plus aria-hidden /> New folder
          </Button>
        )}
        <FolderNameDialog key={naming?.folder?.id ?? "new"} open={naming !== null} folder={naming?.folder ?? null} onClose={() => setNaming(null)} onSave={save} />
      </ChipRow>
    ) : null;

  // On a tile: which folder it's in, to change (editors, once there's a folder).
  const moveMenu = (file: ProjectFile) =>
    on && canEdit && (folders?.length ?? 0) > 0 ? (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Move ${file.name} to a folder`}>
            <FolderInput />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {[{ id: null, name: "No folder" }, ...(folders ?? [])].map((f) => (
            <DropdownMenuItem key={f.id ?? "none"} onSelect={() => void moveTo(file, f.id)}>
              {f.name}
              {folderOf(file) === f.id && <Check aria-hidden className="ml-auto" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    ) : null;

  return { chips, shown, moveMenu };
}

function FolderNameDialog({ open, folder, onClose, onSave }: { open: boolean; folder: FinalFolder | null; onClose: () => void; onSave: (name: string) => Promise<boolean | undefined> }) {
  const [name, setName] = useState(folder?.name ?? "");
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-100">
        <form
          className="flex flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const ok = await onSave(name);
            setBusy(false);
            if (ok) onClose();
          }}
        >
          <DialogHeader>
            <DialogTitle>{folder ? "Rename folder" : "New folder"}</DialogTitle>
            <DialogDescription className="sr-only">A name for a folder of final assets.</DialogDescription>
          </DialogHeader>
          <Input autoFocus aria-label="Folder name" placeholder="e.g. Selects" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !name.trim()}>
              {folder ? "Rename" : "Make folder"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
