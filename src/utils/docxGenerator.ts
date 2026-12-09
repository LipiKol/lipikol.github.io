import { Document, Packer, Paragraph, TextRun } from "docx";
import {
  segmentBijoyTextForPreview,
  type BijoyRenderSegment,
} from "./bijoyToUnicode";

export type DocxFontOption =
  | "Kalpurush"
  | "Nikosh"
  | "SolaimanLipi"
  | "Noto Sans Bengali"
  | "Vrinda"
  | "SutonnyMJ";

function splitSegmentsIntoParagraphLines(
  segments: BijoyRenderSegment[]
): BijoyRenderSegment[][][] {
  const blocks: BijoyRenderSegment[][][] = [[[]]];
  let pendingBreaks = 0;

  const pushTextToCurrentLine = (text: string, kind: "bijoy" | "latin") => {
    if (!text) return;
    if (pendingBreaks >= 2) {
      blocks.push([[]]);
    } else if (pendingBreaks === 1) {
      blocks[blocks.length - 1].push([]);
    }
    pendingBreaks = 0;
    const currentBlock = blocks[blocks.length - 1];
    const currentLine = currentBlock[currentBlock.length - 1];
    currentLine.push({ text, kind });
  };

  for (const seg of segments) {
    const pieces = seg.text.replace(/\r\n?/g, "\n").split("\n");
    pieces.forEach((piece, idx) => {
      if (idx > 0) {
        pendingBreaks += 1;
      }
      if (piece) {
        pushTextToCurrentLine(piece, seg.kind);
      }
    });
  }

  return blocks;
}

export async function generateConverterDocxBlob(
  text: string,
  fontFamily: DocxFontOption,
  title: string,
  bijoySegments?: BijoyRenderSegment[]
): Promise<Blob> {
  const normalized = (text || "").replace(/\r\n/g, "\n").trim();
  const fontSizeHalfPoints = fontFamily === "SutonnyMJ" ? 28 : 24;

  let paragraphs: Paragraph[];

  if (fontFamily === "SutonnyMJ") {
    const resolvedSegments =
      bijoySegments && bijoySegments.length > 0
        ? bijoySegments
        : segmentBijoyTextForPreview(normalized, true);
    const segmentBlocks = splitSegmentsIntoParagraphLines(resolvedSegments);

    paragraphs = segmentBlocks.map((lines) => {
      const runs: TextRun[] = [];
      lines.forEach((lineSegments, idx) => {
        if (idx > 0) {
          runs.push(new TextRun({ break: 1, text: "" }));
        }
        if (lineSegments.length === 0) {
          runs.push(new TextRun({ text: "" }));
          return;
        }
        lineSegments.forEach((seg) => {
          const runFont = seg.kind === "bijoy" ? "SutonnyMJ" : "Calibri";
          const runSize = seg.kind === "bijoy" ? 28 : 24;
          runs.push(
            new TextRun({
              text: seg.text,
              size: runSize,
              font: {
                ascii: runFont,
                hAnsi: runFont,
                cs: runFont,
                eastAsia: runFont,
              },
            })
          );
        });
      });
      return new Paragraph({
        spacing: { after: 160, line: 360 },
        children: runs,
      });
    });
  } else {
    const blocks = normalized ? normalized.split(/\n{2,}/) : [""];
    paragraphs = blocks.map((block) => {
      const lines = block.split("\n");
      const runs: TextRun[] = [];
      lines.forEach((line, idx) => {
        if (idx > 0) {
          runs.push(new TextRun({ break: 1, text: "" }));
        }
        runs.push(
          new TextRun({
            text: line,
            size: fontSizeHalfPoints,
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
  }

  const doc = new Document({
    title,
    creator: "LipiKol — লিপিকল",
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
            size: fontSizeHalfPoints,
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
              top: 1440,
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
