import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface OcrPageInput {
  pageNumber: number;
  imageBase64: string;
  mimeType: "image/jpeg" | "image/png";
  extractedText?: string;
  textHintType?: "unicode" | "bijoy" | "none";
}

interface OcrBatchRequest {
  batchIndex: number;
  pages: OcrPageInput[];
  mode: "smart" | "vision";
}

const BENGALI_OCR_SYSTEM_INSTRUCTION = `You are a precision Bengali and multilingual document OCR engine.
Your sole responsibility is to transcribe the exact text visible in each provided PDF page image into clean, standard UTF-8 Unicode Bengali (and English/numerals where printed).

STRICT ACCURACY RULES:
1. Preserve exact Bengali spelling, including complex conjunct characters (যুক্তাক্ষর such as ক্ষ, জ্ঞ, ত্ত, ন্ত, স্ত, শ্র, হ্ম, ক্ত, দ্ব, ত্ম, ঞ্জ, ষ্ণ, ত্র, ক্র, প্র, ভ্র, দ্ধ, ব্ধ, ল্ল, ম্ম, ন্ন, চ্ছ, জ্জ, ট্ট, ড্ড, শ্চ, ষ্ট, স্থ, স্প, স্ফ).
2. Preserve all vowel signs / kar (া, ি, ী, ু, ূ, ৃ, ে, ৈ, ো, ৌ) and diacritics (হসন্ত ্, রেফ র্, য-ফলা ্য, র-ফলা ্র, ব-ফলা, অনুস্বার ং, বিসর্গ ঃ, চন্দ্রবিন্দু ঁ) accurately. Never drop chandrabindu, bisarga, or hasanta.
3. Preserve exact punctuation (দাঁড়ি ।, comma ,, semicolon ;, colon :, question ?, exclamation !, em-dash —, hyphens, quotes, parentheses) and preserve Bengali numerals (০-৯) vs Western digits (0-9) exactly as printed on the page.
4. Preserve document structure: separate paragraphs with blank lines (\\n\\n), preserve headings on their own lines, and keep bulleted or numbered lists intact. For multi-column layouts, read top-to-bottom within the left column first, then top-to-bottom within the right column. For tables, format rows cleanly with tab or pipe separators so column structure remains readable.
5. Do NOT translate, summarize, paraphrase, modernize old spellings (e.g., সাধু ভাষা or classic orthography like করিতাম, হইয়া, য়/য distinction), or add any commentary, notes, headers, or markdown code blocks.
6. Never invent text for smudges or blank margins. If a page is completely blank, return an empty string "".
7. If supplemental extracted text hints are provided, use them ONLY to disambiguate faint characters when consistent with the visual page image. Always trust the visual page image over scrambled or legacy-encoded PDF text.`;

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function classifyGeminiError(err: unknown): {
  status: number;
  code: string;
  message: string;
  retryable: boolean;
} {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("permission_denied") ||
    lower.includes("403") ||
    lower.includes("401")
  ) {
    return {
      status: 403,
      code: "API_KEY_INVALID",
      message:
        "The server Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.",
      retryable: false,
    };
  }

  if (lower.includes("resource_exhausted") || lower.includes("429") || lower.includes("quota") || lower.includes("rate limit")) {
    return {
      status: 429,
      code: "RATE_LIMITED",
      message:
        "Gemini API rate limit or quota reached. Wait a few seconds and click Retry on this batch.",
      retryable: true,
    };
  }

  if (lower.includes("not_found") || lower.includes("404")) {
    return {
      status: 502,
      code: "MODEL_NOT_FOUND",
      message: "The configured Vision OCR model could not be reached. Please try again shortly.",
      retryable: true,
    };
  }

  if (lower.includes("503") || lower.includes("unavailable") || lower.includes("timeout") || lower.includes("deadline")) {
    return {
      status: 503,
      code: "UPSTREAM_UNAVAILABLE",
      message: "The Vision OCR service is temporarily busy. Please retry this batch.",
      retryable: true,
    };
  }

  return {
    status: 500,
    code: "OCR_FAILED",
    message: rawMessage || "Unexpected OCR processing error.",
    retryable: true,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "50mb" }));

  app.get("/api/health", (_req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const keyConfigured = Boolean(apiKey && apiKey !== "MY_GEMINI_API_KEY");
    res.json({ ok: true, keyConfigured });
  });

  app.post("/api/ocr-batch", async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.",
        code: "API_KEY_MISSING",
        retryable: false,
      });
      return;
    }

    const body = req.body as Partial<OcrBatchRequest>;
    if (!body || !Array.isArray(body.pages) || body.pages.length === 0) {
      res.status(400).json({
        error: "Invalid request: pages array is required.",
        code: "INVALID_REQUEST",
        retryable: false,
      });
      return;
    }

    if (body.pages.length > 10) {
      res.status(400).json({
        error: "Batch size cannot exceed 10 pages per request.",
        code: "BATCH_TOO_LARGE",
        retryable: false,
      });
      return;
    }

    const validatedPages: OcrPageInput[] = [];
    for (const p of body.pages) {
      if (
        !p ||
        typeof p.pageNumber !== "number" ||
        !Number.isInteger(p.pageNumber) ||
        p.pageNumber < 1 ||
        typeof p.imageBase64 !== "string" ||
        p.imageBase64.length === 0 ||
        (p.mimeType !== "image/jpeg" && p.mimeType !== "image/png")
      ) {
        res.status(400).json({
          error: "Each page must include a valid pageNumber, mimeType, and base64 image payload.",
          code: "INVALID_PAGE_PAYLOAD",
          retryable: false,
        });
        return;
      }
      validatedPages.push({
        pageNumber: p.pageNumber,
        imageBase64: p.imageBase64,
        mimeType: p.mimeType,
        extractedText: typeof p.extractedText === "string" ? p.extractedText.slice(0, 12000) : undefined,
        textHintType:
          p.textHintType === "unicode" || p.textHintType === "bijoy" ? p.textHintType : "none",
      });
    }

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

    parts.push({
      text: `Transcribe the following ${validatedPages.length} PDF page image(s) in exact page order. Return structured JSON matching the schema with one entry per pageNumber.`,
    });

    for (const page of validatedPages) {
      let pagePrompt = `--- Page ${page.pageNumber} ---`;
      if (page.extractedText && page.extractedText.trim().length > 0 && body.mode !== "vision") {
        pagePrompt += `\nSupplemental ${page.textHintType === "bijoy" ? "Bijoy-converted" : "PDF"} text hint (verify strictly against the image below; trust the image if anything differs):\n${page.extractedText.trim()}`;
      }
      parts.push({ text: pagePrompt });
      parts.push({
        inlineData: {
          mimeType: page.mimeType,
          data: page.imageBase64,
        },
      });
    }

    let lastError: unknown = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: { parts },
          config: {
            systemInstruction: BENGALI_OCR_SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                pages: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      pageNumber: {
                        type: Type.INTEGER,
                        description: "The 1-based page number matching the input page.",
                      },
                      text: {
                        type: Type.STRING,
                        description: "Exact Unicode Bengali/multilingual transcription of the page.",
                      },
                      scriptDetected: {
                        type: Type.STRING,
                        description: "Detected script summary, e.g. 'Bengali', 'Bengali + English', or 'Blank'.",
                      },
                    },
                    required: ["pageNumber", "text", "scriptDetected"],
                  },
                },
              },
              required: ["pages"],
            },
          },
        });

        const rawText = response.text?.trim() || "";
        if (!rawText) {
          throw new Error("Vision OCR returned an empty response.");
        }

        const parsed = JSON.parse(rawText) as {
          pages?: Array<{ pageNumber: number; text: string; scriptDetected?: string }>;
        };

        if (!parsed.pages || !Array.isArray(parsed.pages)) {
          throw new Error("Vision OCR returned malformed page structure.");
        }

        const resultPages = validatedPages.map((inputPage) => {
          const match = parsed.pages?.find((p) => p.pageNumber === inputPage.pageNumber);
          return {
            pageNumber: inputPage.pageNumber,
            text: typeof match?.text === "string" ? match.text : "",
            scriptDetected: match?.scriptDetected || "Bengali",
          };
        });

        res.json({
          batchIndex: body.batchIndex ?? 0,
          pages: resultPages,
        });
        return;
      } catch (err) {
        lastError = err;
        const classified = classifyGeminiError(err);
        if (!classified.retryable || attempt === 1) {
          res.status(classified.status).json({
            error: classified.message,
            code: classified.code,
            retryable: classified.retryable,
          });
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 1200));
      }
    }

    const fallback = classifyGeminiError(lastError);
    res.status(fallback.status).json({
      error: fallback.message,
      code: fallback.code,
      retryable: fallback.retryable,
    });
  });

  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(`Bangla PDF to DOCX & OCR Studio server listening on port ${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
