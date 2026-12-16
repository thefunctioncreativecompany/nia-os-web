"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { NotYet } from "@/components/nia/not-yet";
import { SettingsCard, SettingsField, settingsInputClassName, settingsSelectClassName } from "@/components/settings/settings-primitives";
import { aiModels, connectAi, disconnectAi, setAiModel } from "@/features/ai/actions";
import { disconnectGoogle, type GoogleStatus } from "@/features/meetings/google-actions";
import { AI_PROVIDER_IDS, AI_PROVIDERS, type AiModel, type AiProvider } from "@/lib/ai-providers";
import type { WorkspaceAiRow } from "@/features/ai/data";

// Settings > Integrations: the accounts Nia connects to. Calendar (Google; Apple later) is each
// person's own; the AI account is the workspace's, connected by its owner (docs/decisions.md,
// 2026-12-15).

export function Integrations({ google, workspaces }: { google: GoogleStatus; workspaces: WorkspaceAiRow[] }) {
  const several = workspaces.length > 1;
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      {workspaces.map((w) => (
        <AiCard key={w.id} workspace={w} showName={several} />
      ))}
      <CalendarCard google={google} />
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-small text-muted-foreground">{label}</span>
      <span className="truncate text-sm font-medium text-foreground">{children}</span>
    </div>
  );
}

function AiCard({ workspace, showName }: { workspace: WorkspaceAiRow; showName: boolean }) {
  const router = useRouter();
  const c = workspace.connection;
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);

  const disconnect = async () => {
    setBusy(true);
    const result = await disconnectAi(workspace.id);
    setBusy(false);
    if (!result.ok) return toast.error(result.message);
    toast.success("AI account disconnected");
    router.refresh();
  };

  return (
    <SettingsCard title={showName ? `AI account · ${workspace.name}` : "AI account"}>
      {c && !changing ? (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-4 rounded-lg bg-muted/60 p-4 sm:grid-cols-2">
            <Row label="Provider">{AI_PROVIDERS[c.provider].name}</Row>
            <Row label="Key">•••• {c.last4}</Row>
            <Row label="Connected by">
              {c.connectedBy} · {new Date(c.connectedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
            </Row>
            {workspace.owner ? <ModelPicker workspaceId={workspace.id} current={c.model} /> : <Row label="Model">{c.model}</Row>}
          </div>
          {workspace.owner ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="md" onClick={() => setChanging(true)} disabled={busy}>
                Change key
              </Button>
              <Button variant="ghost" size="md" onClick={disconnect} disabled={busy} className="text-destructive hover:text-destructive">
                Disconnect
              </Button>
            </div>
          ) : (
            <p className="text-small text-muted-foreground">Only the workspace owner can change this.</p>
          )}
        </div>
      ) : workspace.owner ? (
        <ConnectForm workspaceId={workspace.id} start={c?.provider} onCancel={c ? () => setChanging(false) : undefined} onDone={() => setChanging(false)} />
      ) : (
        <p className="text-sm text-muted-foreground">No AI account yet. Ask the workspace owner to connect one.</p>
      )}
    </SettingsCard>
  );
}

function ConnectForm({ workspaceId, start, onCancel, onDone }: { workspaceId: string; start?: AiProvider; onCancel?: () => void; onDone: () => void }) {
  const router = useRouter();
  const [provider, setProvider] = useState<AiProvider>(start ?? "claude");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const p = AI_PROVIDERS[provider];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    const result = await connectAi(workspaceId, provider, key);
    setBusy(false);
    if (!result.ok) return setProblem(result.message);
    setKey("");
    if (result.warning) toast.warning(result.warning);
    else toast.success(`${p.name} connected`);
    onDone();
    router.refresh();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <p className="text-sm text-muted-foreground">
        Nia&apos;s AI runs on your workspace&apos;s own account and uses its credits.{" "}
        <Link href="/help/ai" className="font-medium text-foreground underline underline-offset-2">
          How to set it up
        </Link>
      </p>
      <div role="radiogroup" aria-label="Provider" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {AI_PROVIDER_IDS.map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={provider === id}
            onClick={() => {
              setProvider(id);
              setProblem(null);
            }}
            className={cn(
              "flex flex-col items-start gap-1 rounded-lg border bg-card p-4 text-left outline-none transition-colors duration-fast focus-visible:ring-3 focus-visible:ring-ring/50",
              provider === id ? "border-nia-blue ring-3 ring-nia-blue/15" : "border-border hover:border-foreground/40",
            )}
          >
            <span className="text-sm font-bold text-foreground">{AI_PROVIDERS[id].name}</span>
            <span className="text-small text-muted-foreground">{AI_PROVIDERS[id].keyLabel}</span>
          </button>
        ))}
      </div>
      <SettingsField id="ai-key" label={p.keyLabel}>
        <Input
          id="ai-key"
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder={p.placeholder}
          aria-invalid={!!problem}
          aria-describedby="ai-key-help"
          className={settingsInputClassName}
        />
        <p id="ai-key-help" className={cn("text-small", problem ? "text-destructive" : "text-muted-foreground")} role={problem ? "alert" : undefined}>
          {problem ?? (
            <>
              {p.help}{" "}
              <a href={p.keyUrl} target="_blank" rel="noreferrer" className="font-medium text-foreground underline underline-offset-2">
                Get a key
              </a>
            </>
          )}
        </p>
      </SettingsField>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy || key.trim().length < 10}>
          {busy ? "Checking…" : "Test and connect"}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" size="md" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
        )}
        <span className="text-small text-muted-foreground">Stored encrypted. Only this workspace uses it.</span>
      </div>
    </form>
  );
}

function ModelPicker({ workspaceId, current }: { workspaceId: string; current: string }) {
  const router = useRouter();
  const [models, setModels] = useState<AiModel[] | null>(null);
  const [value, setValue] = useState(current);
  const [loading, setLoading] = useState(false);

  // The list comes from the provider, so it's asked for when the picker is first opened.
  const load = async () => {
    if (models || loading) return;
    setLoading(true);
    const result = await aiModels(workspaceId);
    setLoading(false);
    if (result.ok) setModels(result.models);
    else toast.error(result.message);
  };

  const change = async (model: string) => {
    const before = value;
    setValue(model);
    const result = await setAiModel(workspaceId, model);
    if (!result.ok) {
      setValue(before);
      return toast.error(result.message);
    }
    router.refresh();
  };

  const options = models ?? [{ id: current, name: current }];
  return (
    <SettingsField id="ai-model" label="Model" className="[&_label]:font-normal [&_label]:text-muted-foreground">
      <Select value={value} onValueChange={change} onOpenChange={(open) => open && load()}>
        <SelectTrigger id="ai-model" className={settingsSelectClassName} onPointerEnter={load} onFocus={load}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.some((m) => m.id === value) ? null : <SelectItem value={value}>{value}</SelectItem>}
          {options.map((m) => (
            <SelectItem key={m.id} value={m.id}>
              {m.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </SettingsField>
  );
}

function CalendarCard({ google }: { google: GoogleStatus }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <SettingsCard title="Calendar">
      <div className="flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border py-3">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-sm font-bold text-foreground">Google Calendar and Meet</span>
            <span className="truncate text-small text-muted-foreground">{google.connected ? `Connected as ${google.email}` : "Book production meetings with a Meet link"}</span>
          </div>
          {!google.configured ? (
            <NotYet>Opens later in the beta</NotYet>
          ) : google.connected ? (
            <Button
              variant="ghost"
              size="md"
              disabled={busy}
              className="text-destructive hover:text-destructive"
              onClick={async () => {
                setBusy(true);
                await disconnectGoogle();
                setBusy(false);
                toast.success("Google disconnected");
                router.refresh();
              }}
            >
              Disconnect
            </Button>
          ) : (
            <Button variant="outline" size="md" asChild>
              <a href={`/api/google/connect?next=${encodeURIComponent("/settings/integrations")}`}>Connect</a>
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 py-3">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-sm font-bold text-muted-foreground">Apple Calendar</span>
          </div>
          <NotYet>Opens later in the beta</NotYet>
        </div>
      </div>
    </SettingsCard>
  );
}
