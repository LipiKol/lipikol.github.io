import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import { convertBijoyToUnicode, detectTextEncodingKind } from "./bijoyToUnicode";
import type { PdfDocumentMeta } from "../types/studio";

let pdfJsPromise: Promise<typeof import("pdfjs-dist")> | null = null;

async function getPdfJs(): Promise<typeof import("pdfjs-dist")> {
  if (!pdfJsPromise) {
    pdfJsPromise = Promise.all([
      import("pdfjs-dist"),
      import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
    ]).then(([pdfjsLib, workerMod]) => {
      pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
      return pdfjsLib;
    });
  }
  return pdfJsPromise;
}

export interface LoadedPdf {
  doc: PDFDocumentProxy;
  destroy: () => Promise<void>;
  meta: PdfDocumentMeta;
}

export interface RenderedPagePayload {
  pageNumber: number;
  imageDataUrl: string;
  imageBase64: string;
  mimeType: "image/jpeg";
  extractedText: string;
  textHintType: "unicode" | "bijoy" | "none";
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const value = bytes / Math.pow(k, i);
  return `${value.toFixed(value >= 10 || i === 0 ? 1 : 2)} ${sizes[i]}`;
}

export async function loadPdfDocument(file: File): Promise<LoadedPdf> {
  const pdfjsLib = await getPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    useSystemFonts: true,
  });

  const doc = await loadingTask.promise;
  return {
    doc,
    destroy: async () => {
      await doc.cleanup();
      await loadingTask.destroy();
    },
    meta: {
      fileName: file.name,
      fileSize: file.size,
      totalPages: doc.numPages,
    },
  };
}

async function extractTextLayerFromPage(page: PDFPageProxy): Promise<{
  text: string;
  encodingKind: "unicode" | "bijoy" | "none";
}> {
  try {
    const textContent = await page.getTextContent();
    const fontNames = Object.values(textContent.styles || {}).map(
      (style) => style.fontFamily || ""
    );

    const lines: string[] = [];
    let currentLine = "";
    let lastY: number | null = null;

    for (const item of textContent.items) {
      if (!("str" in item)) continue;
      const str = item.str;
      const transform = item.transform;
      const y = Array.isArray(transform) && transform.length >= 6 ? transform[5] : 0;

      if (lastY !== null && Math.abs(y - lastY) > 6) {
        if (currentLine.trim()) {
          lines.push(currentLine.trimEnd());
        }
        // Detect larger vertical gap -> paragraph break
        if (Math.abs(y - lastY) > 18 && lines.length > 0 && lines[lines.length - 1] !== "") {
          lines.push("");
        }
        currentLine = str;
      } else {
        if (currentLine && str && !currentLine.endsWith(" ") && !str.startsWith(" ")) {
          currentLine += item.hasEOL ? "\n" : " ";
        }
        currentLine += str;
      }

      if (item.hasEOL) {
        lines.push(currentLine.trimEnd());
        currentLine = "";
        lastY = null;
      } else {
        lastY = y;
      }
    }

    if (currentLine.trim()) {
      lines.push(currentLine.trimEnd());
    }

    const rawText = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    const encodingKind = detectTextEncodingKind(rawText, fontNames);

    if (encodingKind === "bijoy") {
      return {
        text: convertBijoyToUnicode(rawText),
        encodingKind: "bijoy",
      };
    }

    if (encodingKind === "unicode") {
      return {
        text: rawText.normalize("NFC"),
        encodingKind: "unicode",
      };
    }

    return { text: "", encodingKind: "none" };
  } catch {
    return { text: "", encodingKind: "none" };
  }
}

export async function renderPdfPage(
  doc: PDFDocumentProxy,
  pageNumber: number,
  scale: number
): Promise<RenderedPagePayload> {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) {
    throw new Error(`Could not initialize 2D canvas context for page ${pageNumber}.`);
  }

  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);

  // Fill crisp white paper background before rendering PDF page
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvasContext: context,
    viewport,
    canvas,
  }).promise;

  const imageDataUrl = canvas.toDataURL("image/jpeg", 0.9);
  const imageBase64 = imageDataUrl.split(",")[1] || "";

  // Clean up canvas memory immediately
  canvas.width = 0;
  canvas.height = 0;

  const { text, encodingKind } = await extractTextLayerFromPage(page);
  page.cleanup();

  return {
    pageNumber,
    imageDataUrl,
    imageBase64,
    mimeType: "image/jpeg",
    extractedText: text,
    textHintType: encodingKind,
  };
}
