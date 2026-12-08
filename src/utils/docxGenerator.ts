import {
  Document,
  HeadingLevel,
  Packer,
  PageBreak,
  Paragraph,
  TextRun,
} from "docx";
import JSZip from "jszip";
import type { BatchItem, DocxExportOptions, PageResult } from "../types/studio";

function buildParagraphsForPages(
  pages: PageResult[],
  options: DocxExportOptions,
  batchHeading?: string
): Paragraph[] {
  const paragraphs: Paragraph[] = [];
  const { fontFamily, includeBatchHeading, includePageHeadings, pageBreakBetweenPages } = options;

  if (includeBatchHeading && batchHeading) {
    paragraphs.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 120, after: 200 },
        children: [
          new TextRun({
            text: batchHeading,
            bold: true,
            size: 28,
            font: {
              ascii: fontFamily,
              hAnsi: fontFamily,
              cs: fontFamily,
              eastAsia: fontFamily,
            },
          }),
        ],
      })
    );
  }

  pages.forEach((page, pageIdx) => {
    if (pageIdx > 0 && pageBreakBetweenPages) {
      paragraphs.push(
        new Paragraph({
          children: [new PageBreak()],
        })
      );
    }

    if (includePageHeadings) {
      paragraphs.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 180, after: 120 },
          children: [
            new TextRun({
              text: `পৃষ্ঠা ${toBengaliDigits(page.pageNumber)} (Page ${page.pageNumber})`,
              bold: true,
              size: 24,
              color: "334155",
              font: {
                ascii: fontFamily,
                hAnsi: fontFamily,
                cs: fontFamily,
                eastAsia: fontFamily,
              },
            }),
          ],
        })
      );
    }

    const normalized = (page.text || "").replace(/\r\n/g, "\n").trim();
    if (!normalized) {
      paragraphs.push(
        new Paragraph({
          spacing: { after: 160, line: 360 },
          children: [
            new TextRun({
              text: "[Empty / Blank Page]",
              italics: true,
              color: "94A3B8",
              size: 22,
              font: {
                ascii: fontFamily,
                hAnsi: fontFamily,
                cs: fontFamily,
                eastAsia: fontFamily,
              },
            }),
          ],
        })
      );
      return;
    }

    const blocks = normalized.split(/\n{2,}/);
    for (const block of blocks) {
      const lines = block.split("\n");
      const runs: TextRun[] = [];
      lines.forEach((line, lineIdx) => {
        if (lineIdx > 0) {
          runs.push(
            new TextRun({
              break: 1,
              text: "",
            })
          );
        }
        runs.push(
          new TextRun({
            text: line,
            size: 24, // 12pt readable Unicode Bengali
            font: {
              ascii: fontFamily,
              hAnsi: fontFamily,
              cs: fontFamily,
              eastAsia: fontFamily,
            },
          })
        );
      });

      paragraphs.push(
        new Paragraph({
          spacing: { after: 160, line: 360 }, // 1.5x line spacing
          children: runs,
        })
      );
    }
  });

  return paragraphs;
}

function createDocxDocument(paragraphs: Paragraph[], fontFamily: string, title: string): Document {
  return new Document({
    title,
    creator: "Bangla PDF to DOCX & OCR Studio",
    styles: {
      default: {
        document: {
          run: {
            font: {
              ascii: fontFamily,
              hAnsi: fontFamily,
              cs: fontFamily,
              eastAsia: fontFamily,
            },
            size: 24,
          },
          paragraph: {
            spacing: {
              line: 360,
              after: 160,
            },
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1440, // 1 inch
              bottom: 1440,
              left: 1440,
              right: 1440,
            },
          },
        },
        children: paragraphs,
      },
    ],
  });
}

export function toBengaliDigits(num: number): string {
  const digits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return String(num).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}

export async function generateBatchDocxBlob(
  batch: BatchItem,
  baseTitle: string,
  options: DocxExportOptions
): Promise<Blob> {
  const heading = `Batch ${batch.batchNumber} · Pages ${batch.startPage}–${batch.endPage}`;
  const paragraphs = buildParagraphsForPages(batch.pages, options, heading);
  const doc = createDocxDocument(paragraphs, options.fontFamily, `${baseTitle} - ${heading}`);
  return Packer.toBlob(doc);
}

export async function generateMergedDocxBlob(
  batches: BatchItem[],
  baseTitle: string,
  options: DocxExportOptions
): Promise<Blob> {
  const completed = [...batches]
    .filter((b) => b.status === "completed")
    .sort((a, b) => a.startPage - b.startPage);

  const allParagraphs: Paragraph[] = [];
  completed.forEach((batch, idx) => {
    if (idx > 0 && options.pageBreakBetweenPages) {
      allParagraphs.push(new Paragraph({ children: [new PageBreak()] }));
    }
    const heading = `Batch ${batch.batchNumber} · Pages ${batch.startPage}–${batch.endPage}`;
    allParagraphs.push(...buildParagraphsForPages(batch.pages, options, heading));
  });

  const doc = createDocxDocument(allParagraphs, options.fontFamily, baseTitle);
  return Packer.toBlob(doc);
}

export async function generateBatchesZipBlob(
  batches: BatchItem[],
  baseFileName: string,
  options: DocxExportOptions
): Promise<Blob> {
  const zip = new JSZip();
  const cleanName = baseFileName.replace(/\.pdf$/i, "");
  const completed = [...batches]
    .filter((b) => b.status === "completed")
    .sort((a, b) => a.startPage - b.startPage);

  for (const batch of completed) {
    const blob = await generateBatchDocxBlob(batch, cleanName, options);
    const padBatch = String(batch.batchNumber).padStart(2, "0");
    zip.file(
      `${cleanName}_batch-${padBatch}_pages-${batch.startPage}-${batch.endPage}.docx`,
      blob
    );
  }

  return zip.generateAsync({ type: "blob" });
}

export async function generateConverterDocxBlob(
  text: string,
  fontFamily: string,
  title: string
): Promise<Blob> {
  const normalized = (text || "").replace(/\r\n/g, "\n").trim();
  const blocks = normalized ? normalized.split(/\n{2,}/) : [""];
  const paragraphs: Paragraph[] = blocks.map((block) => {
    const lines = block.split("\n");
    const runs: TextRun[] = [];
    lines.forEach((line, idx) => {
      if (idx > 0) {
        runs.push(new TextRun({ break: 1, text: "" }));
      }
      runs.push(
        new TextRun({
          text: line,
          size: 24,
          font: {
            ascii: fontFamily,
            hAnsi: fontFamily,
            cs: fontFamily,
            eastAsia: fontFamily,
          },
        })
      );
    });
    return new Paragraph({
      spacing: { after: 160, line: 360 },
      children: runs,
    });
  });

  const doc = createDocxDocument(paragraphs, fontFamily, title);
  return Packer.toBlob(doc);
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
