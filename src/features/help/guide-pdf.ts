import { BLUE, INK, MUTED, PANEL, RULE, fontData } from "@/features/templates/engine/export";
import { AI_GUIDE } from "./ai-guide";

// The help guide as a PDF, in the same style as Nia's document downloads (templates/engine/
// export.ts): Geist, US Letter, 48pt margins, a 22pt title, section titles with a Nia Blue rule,
// grey-headed tables, page numbers and "Nia" in the footer. Built in the browser on download.

export async function guidePdf(): Promise<Blob> {
  const [{ jsPDF }, { autoTable }, regular, bold] = await Promise.all([import("jspdf"), import("jspdf-autotable"), fontData("Geist-Regular.ttf"), fontData("Geist-Bold.ttf")]);
  const pdf = new jsPDF({ unit: "pt", format: "letter" });
  pdf.addFileToVFS("Geist-Regular.ttf", regular);
  pdf.addFont("Geist-Regular.ttf", "Geist", "normal");
  pdf.addFileToVFS("Geist-Bold.ttf", bold);
  pdf.addFont("Geist-Bold.ttf", "Geist", "bold");
  pdf.setProperties({ title: AI_GUIDE.title, creator: "Nia" });

  const margin = 48;
  const width = pdf.internal.pageSize.getWidth() - margin * 2;
  const bottom = pdf.internal.pageSize.getHeight() - margin - 16;
  let y = margin;
  const room = (needed: number) => {
    if (y + needed <= bottom) return;
    pdf.addPage();
    y = margin;
  };
  const after = () => (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const LINE = 14;

  const paragraph = (text: string, indent = 0, font: "normal" | "bold" = "normal") => {
    pdf.setFont("Geist", font).setFontSize(10).setTextColor(...INK);
    for (const line of pdf.splitTextToSize(text, width - indent) as string[]) {
      room(LINE);
      pdf.text(line, margin + indent, y);
      y += LINE;
    }
  };

  pdf.setFont("Geist", "bold").setFontSize(22).setTextColor(...INK);
  pdf.text(AI_GUIDE.title, margin, y + 18);
  y += 44;
  paragraph(AI_GUIDE.lead);

  for (const section of AI_GUIDE.sections) {
    room(48);
    y += 14;
    pdf.setFont("Geist", "bold").setFontSize(12).setTextColor(...INK);
    pdf.text(section.title, margin, y);
    y += 6;
    pdf.setDrawColor(...BLUE).setLineWidth(1).line(margin, y, margin + width, y);
    y += 18;

    for (const block of section.blocks) {
      if (block.kind === "text") {
        paragraph(block.text);
        y += 4;
      } else if (block.kind === "steps" || block.kind === "points") {
        block.items.forEach((item, i) => {
          const mark = block.kind === "steps" ? `${i + 1}.` : "•";
          const text = typeof item === "string" ? item : `${item.label}: ${item.text}`;
          room(LINE);
          pdf.setFont("Geist", "normal").setFontSize(10).setTextColor(...MUTED);
          pdf.text(mark, margin, y);
          paragraph(text, 16);
          y += 2;
        });
        y += 4;
      } else if (block.kind === "table") {
        autoTable(pdf, {
          startY: y - 6,
          margin: { left: margin, right: margin },
          theme: "grid",
          head: [block.header],
          body: block.rows.map((r) => r.cells),
          styles: { font: "Geist", textColor: INK, lineColor: RULE, lineWidth: 0.5, fontSize: 8.5, cellPadding: { top: 5, bottom: 5, left: 6, right: 6 } },
          headStyles: { fontStyle: "bold", fillColor: PANEL, textColor: MUTED },
          columnStyles: { 0: { cellWidth: 64, fontStyle: "bold" }, 1: { cellWidth: 104, textColor: BLUE } },
          // The Where column links to the provider's key page.
          didDrawCell: (hook: { section: string; row: { index: number }; column: { index: number }; cell: { x: number; y: number; width: number; height: number } }) => {
            const link = hook.section === "body" && hook.column.index === 1 ? block.rows[hook.row.index]?.link : undefined;
            if (link) pdf.link(hook.cell.x, hook.cell.y, hook.cell.width, hook.cell.height, { url: link.href });
          },
        });
        y = after() + 18;
      } else {
        room(LINE * 3);
        paragraph(block.title, 0, "bold");
        const lines = block.text.split("\n").flatMap((l) => (pdf.splitTextToSize(l || " ", width - 20) as string[]));
        // Drawn page by page: a sample that runs past the page continues on the next.
        let i = 0;
        while (i < lines.length) {
          room(12 + 14);
          const fit = Math.max(1, Math.min(lines.length - i, Math.floor((bottom - y - 14) / 12)));
          const boxH = fit * 12 + 14;
          pdf.setFillColor(...PANEL).setDrawColor(...RULE).setLineWidth(0.5).roundedRect(margin, y - 4, width, boxH, 4, 4, "FD");
          pdf.setFont("Geist", "normal").setFontSize(9).setTextColor(...INK);
          lines.slice(i, i + fit).forEach((line, k) => pdf.text(line, margin + 10, y + 10 + k * 12));
          y += boxH + 2;
          i += fit;
          if (i < lines.length) {
            pdf.addPage();
            y = margin;
          }
        }
        y += 10;
      }
    }
  }

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    pdf.setFont("Geist", "normal").setFontSize(8).setTextColor(...MUTED);
    const footY = pdf.internal.pageSize.getHeight() - margin / 2;
    pdf.text("Nia · app.niatechnologies.co/help/ai", margin, footY);
    pdf.text(`Page ${page} of ${pages}`, margin + width, footY, { align: "right" });
  }
  return pdf.output("blob");
}
