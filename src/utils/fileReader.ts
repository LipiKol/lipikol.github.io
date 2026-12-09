import JSZip from "jszip";
import { detectTextEncodingKind } from "./bijoyToUnicode";

export interface ExtractedDocumentFile {
  fileName: string;
  extension: "txt" | "docx";
  text: string;
  fontNames: string[];
  detectedEncoding: "unicode" | "bijoy" | "none";
}

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

function decodeTxtBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  if (bytes.length === 0) return "";

  // UTF-16 LE BOM
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  }
  // UTF-16 BE BOM
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes.subarray(2));
  }
  // UTF-8 BOM
  const hasUtf8Bom =
    bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  const slice = hasUtf8Bom ? bytes.subarray(3) : bytes;

  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(slice);
  } catch {
    // Legacy Bijoy ANSI (.txt) saved from Notepad uses Windows-1252 byte slots
    return new TextDecoder("windows-1252").decode(slice);
  }
}

function getWordXmlAttr(el: Element, localAttr: string): string | null {
  return (
    el.getAttribute(`w:${localAttr}`) ??
    el.getAttribute(localAttr) ??
    null
  );
}

async function extractFromDocxBuffer(buffer: ArrayBuffer): Promise<{
  text: string;
  fontNames: string[];
}> {
  const zip = await JSZip.loadAsync(buffer);
  const docFile = zip.file("word/document.xml");
  if (!docFile) {
    throw new Error("ফাইলটি বৈধ .docx ডকুমেন্ট নয়।");
  }

  const xmlString = await docFile.async("string");
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlString, "application/xml");
  if (xmlDoc.getElementsByTagName("parsererror").length > 0) {
    throw new Error(".docx ডকুমেন্টের XML পড়া যায়নি।");
  }

  const fontSet = new Set<string>();
  const rFontElements = xmlDoc.getElementsByTagNameNS("*", "rFonts");
  for (let i = 0; i < rFontElements.length; i++) {
    const el = rFontElements[i];
    for (const attr of ["ascii", "hAnsi", "cs"]) {
      const val = getWordXmlAttr(el, attr);
      if (val) fontSet.add(val);
    }
  }

  const paragraphEls = xmlDoc.getElementsByTagNameNS("*", "p");
  const paragraphs: string[] = [];

  for (let pIdx = 0; pIdx < paragraphEls.length; pIdx++) {
    const p = paragraphEls[pIdx];
    let pText = "";

    const walkNode = (node: Node) => {
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const el = node as Element;
      const name = el.localName;

      if (name === "t") {
        pText += el.textContent ?? "";
        return;
      }
      if (name === "tab") {
        pText += "\t";
        return;
      }
      if (name === "br" || name === "cr") {
        pText += "\n";
        return;
      }

      // Avoid double-walking nested paragraphs inside tables/footnotes cleanly
      if (el !== p && name === "p") return;

      for (let c = 0; c < el.childNodes.length; c++) {
        walkNode(el.childNodes[c]);
      }
    };

    walkNode(p);
    paragraphs.push(pText);
  }

  const text = paragraphs.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return { text, fontNames: Array.from(fontSet) };
}

export async function extractTextFromUploadedFile(
  file: File
): Promise<ExtractedDocumentFile> {
  const lowerName = file.name.toLowerCase();
  const isTxt = lowerName.endsWith(".txt") || file.type === "text/plain";
  const isDocx =
    lowerName.endsWith(".docx") ||
    file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  if (!isTxt && !isDocx) {
    throw new Error("অনুগ্রহ করে শুধুমাত্র .txt অথবা .docx ফাইল আপলোড করুন।");
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("ফাইলের সাইজ ১৫ মেগাবাইটের বেশি হওয়া যাবে না।");
  }

  const buffer = await file.arrayBuffer();

  if (isTxt) {
    const rawText = decodeTxtBuffer(buffer).replace(/\r\n?/g, "\n");
    return {
      fileName: file.name,
      extension: "txt",
      text: rawText,
      fontNames: [],
      detectedEncoding: detectTextEncodingKind(rawText, []),
    };
  }

  const { text, fontNames } = await extractFromDocxBuffer(buffer);
  return {
    fileName: file.name,
    extension: "docx",
    text,
    fontNames,
    detectedEncoding: detectTextEncodingKind(text, fontNames),
  };
}
