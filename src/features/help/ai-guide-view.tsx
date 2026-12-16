"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, Download } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { BackLink } from "@/components/nia/back-link";
import { AI_GUIDE, type GuideBlock } from "./ai-guide";

// The help page for connecting an AI account (/help/ai), linked from Settings > Integrations.
// Its text lives in ai-guide.ts, shared with the PDF download (guide-pdf.ts).

export function AiGuide() {
  const [saving, setSaving] = useState(false);
  const download = async () => {
    setSaving(true);
    try {
      const [{ guidePdf }, { downloadFile }] = await Promise.all([import("./guide-pdf"), import("@/features/templates/engine/export")]);
      downloadFile(AI_GUIDE.file, await guidePdf());
    } catch {
      toast.error("The PDF couldn't be made. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <article className="flex max-w-3xl flex-col gap-10 px-4 pt-12 pb-15 md:px-page">
      <div className="flex flex-col items-start gap-3">
        <BackLink href="/settings/integrations" className="pb-4 text-sm leading-[1.4] font-bold text-muted-foreground hover:text-foreground">
          ← Back to Integrations
        </BackLink>
        <h1 className="text-h2 font-semibold tracking-tight text-foreground">{AI_GUIDE.title}</h1>
        <p className="text-lead text-muted-foreground">{AI_GUIDE.lead}</p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Button asChild>
            <Link href="/settings/integrations">Open Integrations</Link>
          </Button>
          <Button variant="secondary" onClick={download} disabled={saving}>
            <Download aria-hidden /> {saving ? "Making the PDF…" : "Download PDF"}
          </Button>
        </div>
      </div>

      {AI_GUIDE.sections.map((section) => (
        <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="flex scroll-mt-24 flex-col gap-4">
          <h2 id={`${section.id}-title`} className="text-subtitle font-semibold text-foreground">
            {section.title}
          </h2>
          {section.blocks.map((block, i) => (
            <Block key={i} block={block} />
          ))}
        </section>
      ))}
    </article>
  );
}

function Block({ block }: { block: GuideBlock }) {
  if (block.kind === "text") return <p className="text-sm leading-relaxed text-foreground">{block.text}</p>;
  if (block.kind === "steps")
    return (
      <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed text-foreground marker:text-muted-foreground">
        {block.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ol>
    );
  if (block.kind === "points")
    return (
      <ul className="flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed text-foreground marker:text-muted-foreground">
        {block.items.map((item) => (
          <li key={item.label}>
            <span className="font-semibold">{item.label}:</span> {item.text}
          </li>
        ))}
      </ul>
    );
  if (block.kind === "table")
    return (
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/60 text-small text-muted-foreground">
            <tr>
              {block.header.map((h) => (
                <th key={h} scope="col" className="px-4 py-2.5 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row) => (
              <tr key={row.cells[0]} className="border-t border-border align-top">
                <th scope="row" className="px-4 py-3 font-semibold text-foreground">
                  {row.cells[0]}
                </th>
                <td className="px-4 py-3 whitespace-nowrap">
                  {row.link ? (
                    <a href={row.link.href} target="_blank" rel="noreferrer" className="font-medium text-nia-blue underline-offset-2 hover:underline">
                      {row.cells[1]}
                    </a>
                  ) : (
                    row.cells[1]
                  )}
                </td>
                <td className="px-4 py-3 leading-relaxed text-foreground">{row.cells[2]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  return <Sample title={block.title} text={block.text} />;
}

function Sample({ title, text }: { title: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Couldn't copy. Select the text instead.");
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <Button variant="ghost" size="compact" onClick={copy} aria-label={`Copy: ${title}`}>
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <pre className="overflow-x-auto rounded-lg border border-border bg-muted/40 p-4 font-sans text-small leading-relaxed whitespace-pre-wrap text-foreground">{text}</pre>
    </div>
  );
}
