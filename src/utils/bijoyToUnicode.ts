/**
 * Two-way Bengali Unicode <-> Classic Bijoy (SutonnyMJ ANSI) detector, cleaner, and converter.
 * Handles pre-base kar reordering (ি, ে, ৈ, ো, ৌ), reph (র্ <-> ©), r-fala (্র <-> Ö/ª),
 * j-fala (্য <-> ¨), র‍্য (র\u200D্য <-> i¨), conjunct ligatures, and invisible character cleanup.
 */

const BIJOY_MARKER_REGEX =
  /[†‡Š‹ŒŽÔÕÖ×ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿ©ª¨¶ÁËšÍ¯³µÎÏ”›º½¾]/;
const UNICODE_BENGALI_REGEX = /[\u0980-\u09FF]/;

export function detectTextEncodingKind(
  text: string,
  fontNames: string[] = []
): "unicode" | "bijoy" | "none" {
  const trimmed = text.trim();
  if (!trimmed) return "none";

  const fontJoined = fontNames.join(" ").toLowerCase();
  const hasBijoyFont =
    fontJoined.includes("sutonny") ||
    fontJoined.includes("bijoy") ||
    fontJoined.includes("tonny") ||
    fontJoined.includes("sulekha") ||
    fontJoined.includes("boishakhi") ||
    fontJoined.includes("ekushey");

  const bengaliMatches = trimmed.match(/[\u0980-\u09FF]/g)?.length ?? 0;
  const replacementMatches = trimmed.match(/\uFFFD/g)?.length ?? 0;

  if (replacementMatches > 5 && bengaliMatches < 5) {
    return "none";
  }

  if (hasBijoyFont && bengaliMatches < 10) {
    return "bijoy";
  }

  if (BIJOY_MARKER_REGEX.test(trimmed) && bengaliMatches < 10) {
    return "bijoy";
  }

  if (UNICODE_BENGALI_REGEX.test(trimmed) && bengaliMatches >= 3) {
    return "unicode";
  }

  if (/^[A-Za-z0-9\s.,;:'"?!()\-\/–—]+$/.test(trimmed) && trimmed.length > 20) {
    return "unicode";
  }

  return "none";
}

/**
 * Strip invisible junk characters (BOM, soft hyphen, zero-width space, LTR/RTL marks,
 * replacement char) while keeping valid ZWJ (\u200D) only in র‍্য (র\u200D্য).
 */
export function stripInvisibleCharacters(text: string): string {
  if (!text) return "";
  return text
    .replace(/[\u200B\u200E\u200F\uFEFF\u00AD\uFFFD]/g, "")
    .replace(/\u200C/g, ""); // remove stray ZWNJ
}

function normalizeBengaliUnicode(text: string): string {
  return stripInvisibleCharacters(text)
    .normalize("NFC")
    .replace(/\u09A1\u09BC/g, "\u09DC") // ড + ় -> ড়
    .replace(/\u09A2\u09BC/g, "\u09DD") // ঢ + ় -> ঢ়
    .replace(/\u09AF\u09BC/g, "\u09DF") // য + ় -> য়
    .replace(/ো/g, "ো")
    .replace(/ৌ/g, "ৌ");
}

// Ordered longest-first replacement table for Bijoy (SutonnyMJ) -> Unicode
const BIJOY_TO_UNICODE_MAP: Array<[string, string]> = [
  // Independent vowels
  ["Av", "আ"],
  ["A", "অ"],
  ["B", "ই"],
  ["C", "ঈ"],
  ["D", "উ"],
  ["E", "ঊ"],
  ["F", "ঋ"],
  ["G", "এ"],
  ["H", "ঐ"],
  ["I", "ও"],
  ["J", "ঔ"],

  // Special r + j-fala (র‍্য)
  ["i¨", "র\u200D্য"],

  // Multi-character & special conjunct ligatures
  ["kª", "শ্র"],
  ["n¥", "হ্ম"],
  ["šÍ", "ন্ত"],
  ["š’", "ন্থ"],
  ["›`", "ন্দ"],
  ["›a", "ন্ধ"],
  ["¯Í", "স্ত"],
  ["¯’", "স্থ"],
  ["¯‹", "স্ক"],
  ["¯ú", "স্প"],
  ["¯^", "স্ব"],
  ["”Q", "চ্ছ"],
  ["”P", "চ্চ"],
  ["ÿ", "ক্ষ"],
  ["¶", "ক্ষ"],
  ["Á", "জ্ঞ"],
  ["Ë", "ত্ত"],
  ["Î", "ত্র"],
  ["Ï", "দ্দ"],
  ["×", "দ্ধ"],
  ["Ø", "দ্ব"],
  ["Ù", "দ্ম"],
  ["Ú", "ধ্ব"],
  ["Û", "ন্ন"],
  ["Ü", "ন্ত"],
  ["Ý", "ন্দ"],
  ["Þ", "ন্ধ"],
  ["ß", "প্প"],
  ["à", "প্ত"],
  ["á", "প্ন"],
  ["â", "প্ল"],
  ["ã", "ব্জ"],
  ["ä", "ব্দ"],
  ["å", "ব্ধ"],
  ["æ", "ব্ব"],
  ["ç", "ভ্র"],
  ["è", "ম্ন"],
  ["é", "ম্প"],
  ["ê", "ম্ফ"],
  ["ë", "ম্ব"],
  ["ì", "ম্ভ"],
  ["í", "ম্ম"],
  ["î", "ল্ক"],
  ["ï", "ল্গ"],
  ["ð", "ল্ট"],
  ["ñ", "ল্ড"],
  ["ò", "ল্প"],
  ["ó", "ল্ল"],
  ["ô", "শ্চ"],
  ["õ", "শ্ছ"],
  ["ö", "ষ্ণ"],
  ["÷", "ষ্ট"],
  ["ø", "ষ্ঠ"],
  ["ù", "ষ্ক"],
  ["ú", "ষ্প"],
  ["û", "ষ্ফ"],
  ["ü", "স্ক"],
  ["ý", "স্ট"],
  ["þ", "স্ত"],
  ["º", "ঙ্ক"],
  ["½", "ঙ্গ"],
  ["¾", "জ্জ"],
  ["³", "ক্ত"],
  ["µ", "ক্র"],
  ["‹", "্ক"],
  ["Œ", "ক্ট"],
  ["Ô", "্ত"],
  ["Õ", "্ত"],
  ["Ö", "্র"],
  ["ª", "্র"],
  ["¨", "্য"],
  ["…", "ৃ"],
  ["„", "ৃ"],
  ["¡", "্ব"],
  ["¥", "্ম"],
  ["¬", "্ল"],
  ["Í", "্ত"],

  // Consonants
  ["K", "ক"],
  ["L", "খ"],
  ["M", "গ"],
  ["N", "ঘ"],
  ["O", "ঙ"],
  ["P", "চ"],
  ["Q", "ছ"],
  ["R", "জ"],
  ["S", "ঝ"],
  ["T", "ঞ"],
  ["U", "ট"],
  ["V", "ঠ"],
  ["W", "ড"],
  ["X", "ঢ"],
  ["Y", "ণ"],
  ["Z", "ত"],
  ["_", "থ"],
  ["`", "দ"],
  ["a", "ধ"],
  ["b", "ন"],
  ["c", "প"],
  ["d", "ফ"],
  ["e", "ব"],
  ["f", "ভ"],
  ["g", "ম"],
  ["h", "য"],
  ["i", "র"],
  ["j", "ল"],
  ["k", "শ"],
  ["l", "ষ"],
  ["m", "স"],
  ["n", "হ"],
  ["o", "ড়"],
  ["p", "ঢ়"],
  ["q", "য়"],
  ["r", "ৎ"],
  ["s", "ং"],
  ["t", "ঃ"],
  ["u", "ঁ"],

  // Vowel signs (kars), hasanta & reph
  ["v", "া"],
  ["w", "ি"],
  ["x", "ী"],
  ["y", "ু"],
  ["~", "ূ"],
  ["z", "ূ"],
  ["†", "ে"],
  ["‡", "ে"],
  ["ˆ", "ৈ"],
  ["‰", "ৈ"],
  ["Š", "ৗ"],
  ["&", "্"],
  ["©", "র্"],

  // Punctuation & Numerals
  ["|", "।"],
  ["0", "০"],
  ["1", "১"],
  ["2", "২"],
  ["3", "৩"],
  ["4", "৪"],
  ["5", "৫"],
  ["6", "৬"],
  ["7", "৭"],
  ["8", "৮"],
  ["9", "৯"],
];

const CONSONANT_SET = new Set([
  "ক", "খ", "গ", "ঘ", "ঙ",
  "চ", "ছ", "জ", "ঝ", "ঞ",
  "ট", "ঠ", "ড", "ঢ", "ণ",
  "ত", "থ", "দ", "ধ", "ন",
  "প", "ফ", "ব", "ভ", "ম",
  "য", "র", "ল", "শ", "ষ",
  "স", "হ", "ড়", "ঢ়", "য়",
]);

const PRE_BASE_KARS = new Set(["ি", "ে", "ৈ"]);

function reorderBijoyToUnicodeClusters(input: string): string {
  const chars = Array.from(input);
  const out: string[] = [];
  let i = 0;

  while (i < chars.length) {
    const ch = chars[i];
    if (PRE_BASE_KARS.has(ch) && i + 1 < chars.length && CONSONANT_SET.has(chars[i + 1])) {
      let end = i + 1;
      while (end + 1 < chars.length) {
        if (chars[end + 1] === "্" && end + 2 < chars.length && CONSONANT_SET.has(chars[end + 2])) {
          end += 2;
        } else if (
          chars[end + 1] === "\u200D" &&
          end + 3 < chars.length &&
          chars[end + 2] === "্" &&
          CONSONANT_SET.has(chars[end + 3])
        ) {
          end += 3;
        } else {
          break;
        }
      }
      for (let j = i + 1; j <= end; j++) {
        out.push(chars[j]);
      }
      if (ch === "ে" && end + 1 < chars.length && chars[end + 1] === "া") {
        out.push("ো");
        i = end + 2;
      } else if (
        ch === "ে" &&
        end + 1 < chars.length &&
        (chars[end + 1] === "ৗ" || chars[end + 1] === "ৌ")
      ) {
        out.push("ৌ");
        i = end + 2;
      } else {
        out.push(ch);
        i = end + 1;
      }
    } else {
      out.push(ch);
      i++;
    }
  }

  let result = out.join("");
  result = result.replace(/ো/g, "ো").replace(/ৌ/g, "ৌ");

  // Reorder post-cluster reph (র্) back before the consonant/conjunct cluster.
  // Also handles reph placed between consonant and post-base kar (e.g. কার্ + া -> কার্য -> কার্ + য + া)
  result = result.replace(
    /([\u0995-\u09B9\u09DC-\u09DF](?:\u200D?\u09CD[\u0995-\u09B9\u09DC-\u09DF])*)([\u09BE-\u09CC\u09D7]*)র্([\u09BE-\u09CC\u09D7]*)/g,
    "র্$1$2$3"
  );

  // Re-combine split ে + cluster + া when reph intervened (e.g. ে + ব + র্ + া -> র্বো)
  result = result.replace(
    /(র্[\u0995-\u09B9\u09DC-\u09DF](?:\u09CD[\u0995-\u09B9\u09DC-\u09DF])*)ো/g,
    "$1ো"
  );

  return normalizeBengaliUnicode(result);
}

export function convertBijoyToUnicode(bijoyText: string): string {
  if (!bijoyText) return "";

  const cleanedInput = stripInvisibleCharacters(bijoyText);
  let remaining = cleanedInput;
  let converted = "";

  while (remaining.length > 0) {
    let matched = false;
    for (const [key, val] of BIJOY_TO_UNICODE_MAP) {
      if (remaining.startsWith(key)) {
        converted += val;
        remaining = remaining.slice(key.length);
        matched = true;
        break;
      }
    }
    if (!matched) {
      converted += remaining[0];
      remaining = remaining.slice(1);
    }
  }

  return reorderBijoyToUnicodeClusters(converted);
}

// Longest-first Unicode -> Bijoy (SutonnyMJ ANSI) replacement table
const UNICODE_TO_BIJOY_MAP: Array<[string, string]> = [
  // র‍্য (r + ZWJ + j-fala) must not leave raw ZWJ
  ["র\u200D্য", "i¨"],

  // Multi-consonant & special conjunct ligatures
  ["ক্ষ্ম", "¶¥"],
  ["ক্ষ", "¶"],
  ["জ্ঞ", "Á"],
  ["ত্ত", "Ë"],
  ["ত্র", "Î"],
  ["দ্দ", "Ï"],
  ["দ্ধ", "×"],
  ["দ্ব", "Ø"],
  ["দ্ম", "Ù"],
  ["ধ্ব", "Ú"],
  ["ন্ন", "Û"],
  ["ন্ত", "šÍ"],
  ["ন্থ", "š’"],
  ["ন্দ", "›`"],
  ["ন্ধ", "›a"],
  ["স্ত", "¯Í"],
  ["স্থ", "¯’"],
  ["স্ক", "¯‹"],
  ["স্প", "¯ú"],
  ["স্ব", "¯^"],
  ["শ্র", "kª"],
  ["হ্ম", "n¥"],
  ["ঙ্ক", "º"],
  ["ঙ্গ", "½"],
  ["চ্ছ", "”Q"],
  ["চ্চ", "”P"],
  ["জ্জ", "¾"],
  ["ক্ত", "³"],
  ["ক্র", "µ"],
  ["ক্ট", "Œ"],
  ["ভ্র", "ç"],
  ["ল্ল", "ó"],
  ["শ্চ", "ô"],
  ["শ্ছ", "õ"],
  ["ষ্ণ", "ö"],
  ["ষ্ট", "÷"],
  ["ষ্ঠ", "ø"],

  // Fala forms (must precede generic hasanta)
  ["্র", "Ö"],
  ["্য", "¨"],
  ["্ব", "¡"],
  ["্ম", "¥"],
  ["্ল", "¬"],

  // Independent vowels
  ["আ", "Av"],
  ["অ", "A"],
  ["ই", "B"],
  ["ঈ", "C"],
  ["উ", "D"],
  ["ঊ", "E"],
  ["ঋ", "F"],
  ["এ", "G"],
  ["ঐ", "H"],
  ["ও", "I"],
  ["ঔ", "J"],

  // Consonants
  ["ক", "K"],
  ["খ", "L"],
  ["গ", "M"],
  ["ঘ", "N"],
  ["ঙ", "O"],
  ["চ", "P"],
  ["ছ", "Q"],
  ["জ", "R"],
  ["ঝ", "S"],
  ["ঞ", "T"],
  ["ট", "U"],
  ["ঠ", "V"],
  ["ড", "W"],
  ["ঢ", "X"],
  ["ণ", "Y"],
  ["ত", "Z"],
  ["থ", "_"],
  ["দ", "`"],
  ["ধ", "a"],
  ["ন", "b"],
  ["প", "c"],
  ["ফ", "d"],
  ["ব", "e"],
  ["ভ", "f"],
  ["ম", "g"],
  ["য", "h"],
  ["র", "i"],
  ["ল", "j"],
  ["শ", "k"],
  ["ষ", "l"],
  ["স", "m"],
  ["হ", "n"],
  ["ড়", "o"],
  ["ঢ়", "p"],
  ["য়", "q"],
  ["ৎ", "r"],
  ["ং", "s"],
  ["ঃ", "t"],
  ["ঁ", "u"],

  // Vowel signs & hasanta
  ["া", "v"],
  ["ি", "w"],
  ["ী", "x"],
  ["ু", "y"],
  ["ূ", "~"],
  ["ৃ", "„"],
  ["ে", "†"],
  ["ৈ", "ˆ"],
  ["ৗ", "Š"],
  ["্", "&"],

  // Punctuation & Numerals
  ["।", "|"],
  ["০", "0"],
  ["১", "1"],
  ["২", "2"],
  ["৩", "3"],
  ["৪", "4"],
  ["৫", "5"],
  ["৬", "6"],
  ["৭", "7"],
  ["৮", "8"],
  ["৯", "9"],
];

const POST_BASE_NON_PRE_KARS = new Set(["া", "ী", "ু", "ূ", "ৃ", "ৗ"]);

function reorderUnicodeToBijoyClusters(input: string): string {
  // 1. Clean invisible junk & normalize decomposed nukta letters
  const normalized = normalizeBengaliUnicode(input);

  // 2. Move true reph (র্ NOT preceded by hasanta ্, so ত্র্য doesn't get misread as reph!)
  //    to sit after the consonant/conjunct cluster (and after ু/ূ/ৃ if any, before া/ী)
  const rephReordered = normalized.replace(
    /(^|[^\u09CD])র্([\u0995-\u09B9\u09DC-\u09DF](?:\u09CD[\u0995-\u09B9\u09DC-\u09DF])*)([\u09C1-\u09C4]*)/g,
    (_m, lead: string, cluster: string, innerKars: string) => {
      return `${lead}${cluster}${innerKars}\uE000`;
    }
  );

  // 3. Move pre-base kars (ি, ে, ৈ, and the ে part of ো, ৌ) before the consonant/conjunct cluster
  const chars = Array.from(rephReordered);
  const out: string[] = [];
  let i = 0;

  while (i < chars.length) {
    const ch = chars[i];
    if (CONSONANT_SET.has(ch)) {
      let end = i;
      while (end + 1 < chars.length) {
        if (chars[end + 1] === "্" && end + 2 < chars.length && CONSONANT_SET.has(chars[end + 2])) {
          end += 2;
        } else if (
          chars[end + 1] === "\u200D" &&
          end + 3 < chars.length &&
          chars[end + 2] === "্" &&
          CONSONANT_SET.has(chars[end + 3])
        ) {
          end += 3;
        } else {
          break;
        }
      }

      // Skip optional reph marker right after cluster when checking following vowel sign
      let postIdx = end + 1;
      const hasRephMarker = postIdx < chars.length && chars[postIdx] === "\uE000";
      if (hasRephMarker) {
        postIdx++;
      } else if (
        postIdx + 1 < chars.length &&
        POST_BASE_NON_PRE_KARS.has(chars[postIdx]) &&
        chars[postIdx + 1] === "\uE000"
      ) {
        // e.g. সূর্য: স + ূ + \uE000 -> keep ূ then \uE000
      }

      const next = postIdx < chars.length ? chars[postIdx] : "";
      if (next === "ি" || next === "ে" || next === "ৈ") {
        out.push(next);
        for (let j = i; j <= end; j++) out.push(chars[j]);
        if (hasRephMarker) out.push("\uE000");
        i = postIdx + 1;
      } else if (next === "ো") {
        out.push("ে");
        for (let j = i; j <= end; j++) out.push(chars[j]);
        if (hasRephMarker) out.push("\uE000");
        out.push("া");
        i = postIdx + 1;
      } else if (next === "ৌ") {
        out.push("ে");
        for (let j = i; j <= end; j++) out.push(chars[j]);
        if (hasRephMarker) out.push("\uE000");
        out.push("ৗ");
        i = postIdx + 1;
      } else {
        for (let j = i; j <= end; j++) out.push(chars[j]);
        if (hasRephMarker) out.push("\uE000");
        if (POST_BASE_NON_PRE_KARS.has(next)) {
          out.push(next);
          i = postIdx + 1;
        } else {
          i = hasRephMarker ? postIdx : end + 1;
        }
      }
    } else {
      out.push(ch);
      i++;
    }
  }

  return out.join("");
}

export function convertUnicodeToBijoy(unicodeText: string): string {
  if (!unicodeText) return "";

  const reordered = reorderUnicodeToBijoyClusters(unicodeText);
  let remaining = reordered;
  let output = "";

  while (remaining.length > 0) {
    if (remaining[0] === "\uE000") {
      output += "©";
      remaining = remaining.slice(1);
      continue;
    }

    let matched = false;
    for (const [uni, bijoy] of UNICODE_TO_BIJOY_MAP) {
      if (remaining.startsWith(uni)) {
        output += bijoy;
        remaining = remaining.slice(uni.length);
        matched = true;
        break;
      }
    }

    if (!matched) {
      output += remaining[0];
      remaining = remaining.slice(1);
    }
  }

  return output;
}

/**
 * Fix decomposed Bengali characters (য়, ড়, ঢ়), split vowel signs (ে+া -> ো, ে+ৗ -> ৌ),
 * and invisible clutter in Unicode Bengali text.
 */
export function normalizeBengaliText(text: string): string {
  if (!text) return "";
  return normalizeBengaliUnicode(text);
}

/**
 * Replace accidental pipe characters '|' or double-pipe with proper Bengali দাঁড়ি (।),
 * and tidy spacing before punctuation.
 */
export function fixBengaliPunctuation(text: string): string {
  if (!text) return "";
  return text
    .replace(/\|\|/g, "॥")
    .replace(/\|/g, "।")
    .replace(/\s+([।,;:?!])/g, "$1");
}

/**
 * Clean extra spaces, trailing spaces per line, and collapse 3+ blank lines to 2.
 */
export function cleanBengaliWhitespace(text: string): string {
  if (!text) return "";
  return stripInvisibleCharacters(text)
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export function convertEnglishToBengaliDigits(text: string): string {
  return text.replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function convertBengaliToEnglishDigits(text: string): string {
  return text.replace(/[০-৯]/g, (ch) => {
    const idx = BN_DIGITS.indexOf(ch);
    return idx >= 0 ? String(idx) : ch;
  });
}

export interface TextStatistics {
  chars: number;
  charsNoSpaces: number;
  words: number;
  lines: number;
  paragraphs: number;
  bengaliChars: number;
}

export function computeTextStats(text: string): TextStatistics {
  if (!text) {
    return {
      chars: 0,
      charsNoSpaces: 0,
      words: 0,
      lines: 0,
      paragraphs: 0,
      bengaliChars: 0,
    };
  }
  const trimmed = text.trim();
  const normalizedLines = text.replace(/\r\n/g, "\n");
  return {
    chars: text.length,
    charsNoSpaces: text.replace(/\s/g, "").length,
    words: trimmed ? trimmed.split(/\s+/).length : 0,
    lines: text ? normalizedLines.split("\n").length : 0,
    paragraphs: trimmed ? trimmed.split(/\n{2,}/).filter((p) => p.trim()).length : 0,
    bengaliChars: text.match(/[\u0980-\u09FF]/g)?.length ?? 0,
  };
}
