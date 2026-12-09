import { Document, Packer, Paragraph, TextRun } from "docx";

export type DocxFontOption =
  | "Kalpurush"
  | "Nikosh"
  | "SolaimanLipi"
  | "Noto Sans Bengali"
  | "Vrinda"
  | "SutonnyMJ";

export async function generateConverterDocxBlob(
  text: string,
  fontFamily: DocxFontOption,
  title: string
): Promise<Blob> {
  const normalized = (text || "").replace(/\r\n/g, "\n").trim();
  const blocks = normalized ? normalized.split(/\n{2,}/) : [""];

  const fontSizeHalfPoints = fontFamily === "SutonnyMJ" ? 28 : 24;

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
