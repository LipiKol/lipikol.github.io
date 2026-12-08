/**
 * Two-way Bengali Unicode <-> Classic Bijoy (SutonnyMJ ANSI) detector, cleaner, and converter.
 * - Preserves English words, A-Z/a-z, hyphenated English (zoom-in, slow pan), and alphanumeric tokens (1080p, 4K).
 * - Preserves dashes/bullets safely in SutonnyMJ so (—, –, -, •, ◦) never render as broken Bengali glyphs (ু, ড়, ঙ).
 * - Accurately maps pre-base kars (ি, ে, ৈ, ো, ৌ), reph (র্ <-> ©), r-fala (্র <-> Ö), j-fala (্য <-> ¨), র‍্য (র\u200D্য <-> i¨),
 *   and standard conjuncts (ক্ষ, জ্ঞ, ন্ত, ন্ড, ন্ট, ল্ড, ক্স, ণ্ড, স্ক্র, ঙ্ক, গ্র, দ্ধ, ন্ম, etc.).
 */

const BIJOY_MARKER_REGEX =
  /[†‡Š‹ŒŽÔÕÖ×ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿ©ª¨¶ÁËšÍ¯³µÎÏ”›º½¾¼¹¸·ÀÂÃÄÅÆÇÈÉÊ]/;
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
 * stray ZWNJ, replacement char) while keeping valid ZWJ (\u200D) in র‍্য.
 */
export function stripInvisibleCharacters(text: string): string {
  if (!text) return "";
  return text
    .replace(/[\u200B\u200C\u200E\u200F\uFEFF\u00AD\uFFFD]/g, "")
    .replace(/([^\u09B0])\u200D/g, "$1"); // only keep ZWJ after র (\u09B0)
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
  ["šU", "ন্ট"],
  ["šW", "ন্ড"],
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
  ["À", "জ্ঝ"],
  ["Â", "জ্ব"],
  ["Ã", "ঞ্চ"],
  ["Ä", "ঞ্ছ"],
  ["Å", "ঞ্জ"],
  ["Æ", "ঞ্ঝ"],
  ["Ç", "ট্ট"],
  ["È", "ড্ড"],
  ["É", "ণ্ট"],
  ["Ê", "ণ্ঠ"],
  ["Ë", "ত্ত"],
  ["Ì", "ণ্ড"],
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
  ["¸", "গ্ধ"],
  ["¹", "গ্ন"],
  ["º", "ঙ্ক"],
  ["¼", "ঙ্খ"],
  ["½", "ঙ্গ"],
  ["¾", "জ্জ"],
  ["¿", "জ্জ্ব"],
  ["³", "ক্ত"],
  ["µ", "ক্র"],
  ["·", "ক্স"],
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

  result = result.replace(
    /([\u0995-\u09B9\u09DC-\u09DF](?:\u200D?\u09CD[\u0995-\u09B9\u09DC-\u09DF])*)([\u09BE-\u09CC\u09D7]*)র্([\u09BE-\u09CC\u09D7]*)/g,
    "র্$1$2$3"
  );

  result = result.replace(
    /(র্[\u0995-\u09B9\u09DC-\u09DF](?:\u09CD[\u0995-\u09B9\u09DC-\u09DF])*)ো/g,
    "$1ো"
  );

  return normalizeBengaliUnicode(result);
}

// Known Bijoy words that happen to contain only ASCII letters (no high-ANSI markers)
const KNOWN_BIJOY_WORDS = new Set([
  // Common lowercase Bijoy words
  "me", "gb", "eb", "ab", "cb", "kb", "mb", "bq", "fq", "gq", "hq", "jq", "kq", "mq", "nq",
  "feb", "kni", "mgq", "djb", "bvg", "fvj", "evsjv", "gvbyl", "wK", "wZb", "mr",
  "ej", "nj", "Kj", "Pj", "Ki", "Mi", "Pi", "Ri", "Zi", "Wi", "Gi", "Ai", "Bi", "Di",
  "Kjg", "Kgj", "Mgb", "Pjb", "Kib", "Rjb",
  // Common uppercase-initial / short Bijoy words
  "A", "B", "D", "G", "I",
  "Av", "GK", "GB", "IB", "KB", "WU", "KU", "PU", "MU", "RU",
  "Ges", "Ggb", "GLb", "GKU", "Ask", "esk", "grm", "Drm",
]);

// Known 2-letter uppercase English acronyms (excludes Bijoy pairs like WU=ডট, GK=এক, GB=এই)
const KNOWN_2_LETTER_ACRONYMS = new Set([
  "AI", "UI", "UX", "HD", "OK", "TV", "PC", "OS", "IP", "ID", "HR", "PR", "IT", "CS",
  "DB", "QA", "CV", "PM", "AM", "US", "UK", "UN", "EU", "BD", "KB", "MB", "GB", "TB",
  "PX", "EM", "VR", "AR", "ML", "DL", "JS", "TS", "CI", "CD", "VS", "FX", "FM", "AC",
  "DC", "UV", "IR", "IQ", "EQ", "DJ", "HP", "LG", "AD", "BC",
]);

function hasImpossibleBijoyEnglishPattern(core: string): boolean {
  const lower = core.toLowerCase();
  // Bijoy 'w' (ি) is a pre-base kar and NEVER ends a word (e.g., slow, show, view, window, new, now)
  if (/w$/.test(lower)) return true;
  // Bijoy 'y' (ু) NEVER starts a word (e.g., you, your, yes, year)
  if (/^y/.test(lower)) return true;
  // Bijoy 'r' (ৎ) and 't' (ঃ) NEVER precede English vowels a/e/i/o/u/y
  if (/[rt][aeiouy]/.test(lower)) return true;
  // Bijoy 'u' (ঁ) NEVER precedes a consonant/vowel at word start
  if (/^[^vwxyA]*u/.test(core)) return true;
  // Common English vowel/consonant clusters absent in Bijoy ASCII
  if (/(oo|ee|ea|ou|au|ai|ie|ei|ui|io|ia|oa|ck|qu|wh|ing|tion|sion|ment|ness|able|ible|ous|ful|less)/.test(lower)) {
    return true;
  }
  // English 'x' after vowel at end or before t/p/c/a (box, fix, flex, index, pixel, export, extra, text)
  if (/[aeiou]x($|[tpca])/.test(lower)) return true;
  // Lowercase words starting with 'w' followed by English vowel/r/h (word, web, with, work, way, write)
  if (/^w[oaeurh]/.test(lower)) return true;
  return false;
}

function isLikelyEnglishToken(token: string): boolean {
  // Never skip tokens that contain any high-ANSI Bijoy marker or Bijoy symbols (&, _, `, ~, |)
  if (BIJOY_MARKER_REGEX.test(token) || /[&_`~|]/.test(token)) {
    return false;
  }

  // Strip surrounding standard ASCII punctuation to inspect core word
  const core = token.replace(/^[("'[{<.,;:!?]+|[)"'\]}>.,;:!?]+$/g, "");
  if (!core) return false;

  // URLs, emails, paths
  if (/^(https?:\/\/|www\.)/i.test(core) || core.includes("@") || core.includes("/")) {
    return true;
  }

  // Must be pure ASCII letters/digits/hyphens
  if (!/^[A-Za-z0-9-]+$/.test(core)) {
    return false;
  }

  // Pure numeric tokens (e.g. 2026) in Bijoy convert to Bengali digits (২০২৬)
  if (/^[0-9]+$/.test(core)) {
    return false;
  }

  // Hyphenated letter/digit tokens like zoom-in, slow-pan, A-Z, a-z, e-mail
  if (core.includes("-") && /[A-Za-z]/.test(core)) {
    return true;
  }

  // Mixed digits + letters like 1080p, 4K, MP4, H264
  if (/[0-9]/.test(core) && /[A-Za-z]/.test(core)) {
    return true;
  }

  // Known Bijoy words (case-sensitive) should always convert to Bengali
  if (KNOWN_BIJOY_WORDS.has(core)) {
    return false;
  }

  // 2-letter ALL-CAPS: only preserve recognized English acronyms (keeps Bijoy WU, GK, GB as Bengali)
  if (/^[A-Z]{2}$/.test(core)) {
    return KNOWN_2_LETTER_ACRONYMS.has(core);
  }

  // 3+ ALL-CAPS letters (PDF, DOCX, ANSI, RGB, CPU, FPS, OCR, HTML, JSON)
  if (/^[A-Z]{3,}$/.test(core)) {
    return true;
  }

  // Any word starting with Bijoy post-markers / impossibles (o, p, q, r, s, t, u, v, x, y, z) followed by a letter
  if (/^[o-vx-zO-VX-Z][A-Za-z]+$/.test(core)) {
    return true;
  }

  // Impossible-in-Bijoy English patterns (e.g. slow, view, window, text, blur, screen, export, you)
  if (core.length >= 2 && hasImpossibleBijoyEnglishPattern(core)) {
    return true;
  }

  // Title-cased English words (e.g. Google, Docs, Blur, Zoom, Pan, Child, Ground)
  if (/^[A-Z][a-z]{2,}$/.test(core) && /[aeiouy]/.test(core.slice(1)) && !/[vwxy]/.test(core)) {
    return true;
  }

  // Pure lowercase English words (>= 3 chars) with NO Bijoy vowel markers (v, w, x, y, z)
  if (/^[a-z]{3,}$/.test(core) && !/[vwxyz]/.test(core)) {
    return true;
  }

  return false;
}

function convertBijoySegment(segment: string): string {
  if (segment === "·") return segment;
  let remaining = segment;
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

export function convertBijoyToUnicode(
  bijoyText: string,
  options: { preserveEnglish?: boolean } = { preserveEnglish: true }
): string {
  if (!bijoyText) return "";

  const cleanedInput = stripInvisibleCharacters(bijoyText);
  const preserveEnglish = options.preserveEnglish !== false;

  if (!preserveEnglish) {
    return convertBijoySegment(cleanedInput);
  }

  // Split by whitespace so English words/tokens stay 100% untouched
  const parts = cleanedInput.split(/(\s+)/);
  const mapped = parts.map((part) => {
    if (!part || /^\s+$/.test(part)) return part;
    if (isLikelyEnglishToken(part)) {
      return part;
    }
    return convertBijoySegment(part);
  });

  return mapped.join("");
}

// Longest-first Unicode -> Bijoy (SutonnyMJ ANSI) replacement table
const UNICODE_TO_BIJOY_MAP: Array<[string, string]> = [
  // র‍্য (r + ZWJ + j-fala)
  ["র\u200D্য", "i¨"],

  // Multi-consonant & special conjunct ligatures
  ["ক্ষ্ম", "¶¥"],
  ["ক্ষ", "¶"],
  ["জ্ঞ", "Á"],
  ["জ্ঝ", "À"],
  ["জ্ব", "Â"],
  ["ঞ্চ", "Ã"],
  ["ঞ্ছ", "Ä"],
  ["ঞ্জ", "Å"],
  ["ঞ্ঝ", "Æ"],
  ["ট্ট", "Ç"],
  ["ড্ড", "È"],
  ["ণ্ট", "É"],
  ["ণ্ঠ", "Ê"],
  ["ত্ত", "Ë"],
  ["ণ্ড", "Ì"],
  ["ত্র", "Î"],
  ["দ্দ", "Ï"],
  ["দ্ধ", "×"],
  ["দ্ব", "Ø"],
  ["দ্ম", "Ù"],
  ["ধ্ব", "Ú"],
  ["ন্ন", "Û"],
  ["ন্ত", "šÍ"],
  ["ন্থ", "š’"],
  ["ন্ট", "šU"],
  ["ন্ড", "šW"],
  ["ন্দ", "›`"],
  ["ন্ধ", "›a"],
  ["স্ত", "¯Í"],
  ["স্থ", "¯’"],
  ["স্ক", "¯‹"],
  ["স্প", "¯ú"],
  ["স্ব", "¯^"],
  ["শ্র", "kª"],
  ["হ্ম", "n¥"],
  ["গ্ধ", "¸"],
  ["গ্ন", "¹"],
  ["ঙ্ক", "º"],
  ["ঙ্খ", "¼"],
  ["ঙ্গ", "½"],
  ["জ্জ্ব", "¿"],
  ["জ্জ", "¾"],
  ["ক্ত", "³"],
  ["ক্র", "µ"],
  ["ক্স", "·"],
  ["ক্ট", "Œ"],
  ["ভ্র", "ç"],
  ["ল্ক", "î"],
  ["ল্গ", "ï"],
  ["ল্ট", "ð"],
  ["ল্ড", "ñ"],
  ["ল্প", "ò"],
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

/**
 * Normalize punctuation & bullets before SutonnyMJ encoding so dashes (—, –) and bullets (•, ◦)
 * never collide with Windows-1252 glyphs inside SutonnyMJ (which display as ু, ড়, ঙ).
 */
function sanitizePunctuationForBijoy(text: string): string {
  return text
    .replace(/[\u2014\u2013]/g, "-") // em-dash & en-dash -> standard hyphen '-'
    .replace(/[\u2022\u25E6\u25AA\u25CF]/g, "-") // bullets (•, ◦, ▪, ●) -> clean '-'
    .replace(/[\u201C\u201D]/g, '"') // smart double quotes -> ASCII "
    .replace(/[\u2018\u2019]/g, "'"); // smart single quotes -> ASCII '
}

function reorderUnicodeToBijoyClusters(input: string): string {
  const cleaned = sanitizePunctuationForBijoy(normalizeBengaliUnicode(input));

  // Move true reph (র্ NOT preceded by hasanta ্) to sit after the consonant/conjunct cluster
  const rephReordered = cleaned.replace(
    /(^|[^\u09CD])র্([\u0995-\u09B9\u09DC-\u09DF](?:\u09CD[\u0995-\u09B9\u09DC-\u09DF])*)([\u09C1-\u09C4]*)/g,
    (_m, lead: string, cluster: string, innerKars: string) => {
      return `${lead}${cluster}${innerKars}\uE000`;
    }
  );

  // Move pre-base kars (ি, ে, ৈ, and the ে part of ো, ৌ) before the consonant/conjunct cluster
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

      let postIdx = end + 1;
      const hasRephMarker = postIdx < chars.length && chars[postIdx] === "\uE000";
      if (hasRephMarker) {
        postIdx++;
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
      // English letters A-Z, a-z, 0-9, spaces, and standard ASCII punctuation pass through untouched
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
