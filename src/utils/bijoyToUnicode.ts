/**
 * Canonical Bengali Unicode <-> Classic Bijoy (SutonnyMJ ANSI) Converter Engine
 *
 * Follows the standard open-source Avro / Bijoy Classic (SutonnyMJ) glyph mapping:
 * - Accurate SutonnyMJ ligatures: প্র (cÖ), ক্র (µ), গ্র (MÖ), ত্র (Î), দ্র (`ª), ব্র (eª),
 *   শ্র (kÖ), ল্ড (ì), ন্ন (bœ), রু (iæ), রূ (iƒ), শু (ï), গু (¸), হু (û), ন্ড (Û),
 *   ন্ট (›U), ন্ত (šÍ), স্ত (¯Í), ন্ত্র (š¿), ন্ধ (Ü), ক্ষ (ÿ), জ্ঞ (Á), স্ক্র (¯Œ),
 *   চ্ছ (”Q), ক্স (·), ণ্ড (Ð), ঙ্ক (¼), etc.
 * - Full pre-kar (ি, ে, ৈ), compound kar (ো = ে+া, ৌ = ে+ৗ), reph (র্ <-> ©),
 *   r-phala (্র <-> Ö/ª/«), j-phala (্য <-> ¨), and র‍্য (i¨) reordering.
 * - Preserves English words/letters (A-Z, a-z, e.g. slow pan, blur, zoom-in, 1080p) untouched.
 * - Protects bullets (•, ◦, ▪) and dashes (—, –, -) from SutonnyMJ ANSI glyph collisions (ঙ, ড়, ু).
 */

// Unambiguous high-ANSI / Windows-1252 Bijoy SutonnyMJ markers (never occur in plain English/Arabic/Hindi)
const BIJOY_CORE_MARKER_REGEX =
  /[¡¢£¤¥¦§¨©ª¬­®¯°±²³´µ¶·¸¹º¼½¾¿ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿŠŒŽšœžŸƒˆ‰‚„†‡‹›˜™]/;
// Full Bijoy marker set including typographic punctuation slots (« » ‘ ’ “ ” • – — …)
const BIJOY_MARKER_REGEX =
  /[¡¢£¤¥¦§¨©ª«¬­®¯°±²³´µ¶·¸¹º»¼½¾¿ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿŠŒŽšœžŸƒˆ‰‚„…†‡•–—‘’“”‹›˜™]/;
const UNICODE_BENGALI_REGEX = /[\u0980-\u09FF]/;

const PRE_BASE_KARS = new Set(["ি", "ে", "ৈ"]);
const POST_BASE_KARS = new Set(["া", "ো", "ৌ", "ৗ", "ু", "ূ", "ী", "ৃ"]);
const ALL_KARS = new Set([...PRE_BASE_KARS, ...POST_BASE_KARS]);

const CONSONANT_SET = new Set([
  "ক", "খ", "গ", "ঘ", "ঙ",
  "চ", "ছ", "জ", "ঝ", "ঞ",
  "ট", "ঠ", "ড", "ঢ", "ণ",
  "ত", "থ", "দ", "ধ", "ন",
  "প", "ফ", "ব", "ভ", "ম",
  "য", "র", "ল", "শ", "ষ",
  "স", "হ", "ড়", "ঢ়", "য়",
  "ৎ", "ং", "ঃ", "ঁ",
]);

// Core consonants capable of forming halant conjuncts (excludes ৎ, ং, ঃ, ঁ)
const JOINABLE_CONSONANT_SET = new Set([
  "ক", "খ", "গ", "ঘ", "ঙ",
  "চ", "ছ", "জ", "ঝ", "ঞ",
  "ট", "ঠ", "ড", "ঢ", "ণ",
  "ত", "থ", "দ", "ধ", "ন",
  "প", "ফ", "ব", "ভ", "ম",
  "য", "র", "ল", "শ", "ষ",
  "স", "হ", "ড়", "ঢ়", "য়",
]);

function isBanglaPreKar(c: string): boolean {
  return PRE_BASE_KARS.has(c);
}

function isBanglaPostKar(c: string): boolean {
  return POST_BASE_KARS.has(c);
}

function isBanglaKar(c: string): boolean {
  return ALL_KARS.has(c);
}

function isBanglaHalant(c: string): boolean {
  return c === "্";
}

function isBanglaNukta(c: string): boolean {
  return c === "ঁ" || c === "ং" || c === "ঃ";
}

function isBanglaChandrabindu(c: string): boolean {
  return c === "ঁ";
}

function isBanglaBanjonborno(c: string): boolean {
  return CONSONANT_SET.has(c);
}

function isJoinableConsonant(c: string): boolean {
  return JOINABLE_CONSONANT_SET.has(c);
}

function isSpace(c: string): boolean {
  return c === " " || c === "\t" || c === "\n" || c === "\r" || c === "";
}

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
 * stray ZWNJ, replacement char) while keeping valid ZWJ/ZWNJ in র‍্য / র‌্য.
 */
export function stripInvisibleCharacters(text: string): string {
  if (!text) return "";
  return text
    .replace(/[\u200B\uFEFF\u00AD\uFFFD]/g, "")
    .replace(/([\u0980-\u09FF])[\u200E\u200F]+/g, "$1")
    .replace(/[\u200E\u200F]+([\u0980-\u09FF])/g, "$1")
    .replace(/([\u0980-\u09AF\u09B1-\u09FF])[\u200C\u200D]+/g, "$1")
    .replace(/\u09B0[\u200C\u200D]+([\u0980-\u09CC\u09CE-\u09FF])/g, "র$1");
}

function normalizeBengaliUnicode(text: string): string {
  return stripInvisibleCharacters(text)
    .normalize("NFC")
    .replace(/\u09A1\u09BC/g, "\u09DC") // ড + ় -> ড়
    .replace(/\u09A2\u09BC/g, "\u09DD") // ঢ + ় -> ঢ়
    .replace(/\u09AF\u09BC/g, "\u09DF") // য + ় -> য়
    .replace(/অা/g, "আ")
    .replace(/ো/g, "ো")
    .replace(/ৌ/g, "ৌ");
}

// ============================================================================
// 1. CANONICAL BIJOY (SutonnyMJ ANSI) -> UNICODE BENGALI ENGINE
// ============================================================================

const BIJOY_PRE_REPLACEMENTS: Array<[string, string]> = [
  ["yy", "y"],
  ["vv", "v"],
  ["\u00AD\u00AD", "\u00AD"],
  ["y&", "y"],
  ["\u201E&", "\u201E"],
  ["\u2021u", "u\u2021"],
  ["\u2020u", "u\u2020"],
  ["\u2030u", "u\u2030"],
  ["\u02C6u", "u\u02C6"],
  ["wu", "uw"],
];

// Ordered longest-first for Bijoy ANSI -> Unicode
const BIJOY_TO_UNICODE_ENTRIES: Array<[string, string]> = [
  // Multi-character SutonnyMJ conjuncts & special ligatures (must precede single-byte entries)
  ["\u201DQ\u00A1", "চ্ছ্ব"], // ”Q¡
  ["\u201DQ\u00A6", "চ্ছ্ব"], // ”Q¦
  ["\u00AF\u2014\u00A1", "স্ত্ব"], // ¯—¡
  ["\u00AF\u00CD\u00A1", "স্ত্ব"], // ¯Í¡
  ["\u0161\u2014\u00A1", "ন্ত্ব"], // š—¡
  ["\u0161\u00CD\u00A1", "ন্ত্ব"], // šÍ¡
  ["\u00BE\u00A1", "জ্জ্ব"], // ¾¡
  ["\u00CB\u00A1", "ত্ত্ব"], // Ë¡
  ["`\u00AA\u201C", "দ্রু"], // `ª“
  ["`\u00AA\u00E6", "দ্রু"], // `ªæ
  ["`\u00D6\u00E6", "দ্রু"], // `Öæ
  ["`\u00AB\u00E6", "দ্রু"], // `«æ
  ["`\u00AB\u201C", "দ্রু"], // `«“
  ["\u00E5\u201C", "ভ্রু"], // å“
  ["\u00E5\u00E6", "ভ্রু"], // åæ
  ["f\u00D6\u00E6", "ভ্রু"], // fÖæ
  ["f\u00AA\u00E6", "ভ্রু"], // fªæ
  ["f\u00D6\u201C", "ভ্রু"], // fÖ“
  ["f\u00AA\u201C", "ভ্রু"], // fª“
  ["\u00A4\u00F8", "ম্ল"], // ¤ø
  ["\u00A4\u00AD", "ম্ল"], // ¤­
  ["\u00AF\u00F8", "স্ল"], // ¯ø
  ["\u00AF\u00AD", "স্ল"], // ¯­
  ["M\u00D6\u00E6", "গ্রু"], // MÖæ
  ["M\u00D6y", "গ্রু"], // MÖy
  ["M\u00AA\u00E6", "গ্রু"], // Mªæ
  ["M\u00AAy", "গ্রু"], // Mªy
  ["c\u00D6\u00E6", "প্রু"], // cÖæ
  ["c\u00AA\u00E6", "প্রু"], // cªæ
  ["c\u00D6\u201C", "প্রু"], // cÖ“
  ["c\u00AA\u201C", "প্রু"], // cª“
  ["e\u00AA\u00E6", "ব্রু"], // eªæ
  ["e\u00D6\u00E6", "ব্রু"], // eÖæ
  ["e\u00AA\u201C", "ব্রু"], // eª“
  ["e\u00D6\u201C", "ব্রু"], // eÖ“
  ["k\u00D6\u00E6", "শ্রু"], // kÖæ
  ["k\u00AA\u00E6", "শ্রু"], // kªæ
  ["k\u00D6\u201C", "শ্রু"], // kÖ“
  ["k\u00AA\u201C", "শ্রু"], // kª“
  ["i\u00A8", "র\u200D্য"], // i¨ -> র‍্য
  ["\u00AA\u00A8", "্র্য"], // ª¨
  ["\u00AB\u00A8", "্র্য"], // «¨
  ["\u00D6\u00A8", "্র্য"], // Ö¨
  ["i\u201C", "রু"], // i“ -> রু
  ["i\u00E6", "রু"], // iæ -> রু
  ["i\u0192", "রূ"], // iƒ -> রূ
  ["i\u201A", "রূ"], // i‚ -> রূ
  ["K\u00A1", "ক্ব"], // K¡
  ["K\u00AC", "ক্ল"], // K¬
  ["\u00AF\u0152", "স্ক্র"], // ¯Œ
  ["\u00AF\u2039\u00D6", "স্ক্র"], // ¯‹Ö
  ["\u00AF\u2039\u00AB", "স্ক্র"], // ¯‹«
  ["\u00AE\u0152", "ষ্ক্র"], // ®Œ
  ["M\u0153", "গ্ন"], // Mœ
  ["M\u00A5", "গ্ম"], // M¥
  ["M\u00A1", "গ্ব"], // M¡
  ["M^", "গ্ব"],
  ["M\u00A6", "গ্ব"], // M¦
  ["M\u00AD", "গ্ল"], // M­
  ["M\u00F8", "গ্ল"], // Mø
  ["N\u0153", "ঘ্ন"], // Nœ
  ["\u2022\u00FF", "ঙ্ক্ষ"], // •ÿ
  ["\u2022\u00B6", "ঙ্ক্ষ"], // •¶
  ["\u00FF\u00A5", "ক্ষ্ম"], // ÿ¥
  ["\u00B6\u00A5", "ক্ষ্ম"], // ¶¥
  ["\u2022L", "ঙ্খ"], // •L
  ["\u2022N", "ঙ্ঘ"], // •N
  ["\u201DP", "চ্চ"], // ”P
  ["\u201DQ", "চ্ছ"], // ”Q
  ["\u201DT", "চ্ঞ"], // ”T
  ["R\u00A1", "জ্ব"], // R¡
  ["U\u00A1", "ট্ব"], // U¡
  ["U\u00A5", "ট্ম"], // U¥
  ["\u0161\u2018", "ন্তু"], // š‘
  ["Y\u0153", "ণ্ণ"], // Yœ
  ["Y\u00A5", "ণ্ম"], // Y¥
  ["Y^", "ণ্ব"],
  ["Z\u0153", "ত্ন"], // Zœ
  ["Z\u00A5", "ত্ম"], // Z¥
  ["Z\u00A1", "ত্ব"], // Z¡
  ["_¡", "থ্ব"],
  ["\u02DCM", "দ্গ"], // ˜M
  ["\u02DCN", "দ্ঘ"], // ˜N
  ["\u02DC\u00A1", "দ্ব"], // ˜¡
  ["\u2122\u00A2\u00D6", "দ্ভ্র"], // ™¢Ö
  ["\u2122\u00A2\u00AA", "দ্ভ্র"], // ™¢ª
  ["\u2122\u00A2", "দ্ভ"], // ™¢
  ["a\u0178", "ধ্ব"], // aŸ
  ["a\u00A1", "ধ্ব"], // a¡
  ["a\u00A5", "ধ্ম"], // a¥
  ["\u203AU", "ন্ট"], // ›U
  ["\u0161U", "ন্ট"], // šU
  ["\u203AW", "ন্ড"], // ›W
  ["\u0161W", "ন্ড"], // šW
  ["\u0161\u00BF", "ন্ত্র"], // š¿
  ["\u0161\u2014", "ন্ত"], // š—
  ["\u0161\u00CD", "ন্ত"], // šÍ
  ["\u203A\u2014", "ন্ত"], // ›—
  ["\u203A\u00CD", "ন্ত"], // ›Í
  ["\u0161\u2019", "ন্থ"], // š’
  ["\u203A`", "ন্দ"], // ›`
  ["\u0161`", "ন্দ"], // š`
  ["\u203Aa", "ন্ধ"], // ›a
  ["\u0161a", "ন্ধ"], // ša
  ["\u203A\u00D8", "ন্দ্ব"], // ›Ø
  ["\u0161\u00D8", "ন্দ্ব"], // šØ
  ["\u0161^", "ন্ব"], // š^
  ["b\u0153", "ন্ন"], // bœ -> ন্ন
  ["b\u00A5", "ন্ম"], // b¥
  ["c\u0153", "প্ন"], // cœ
  ["c\u00F8", "প্ল"], // cø
  ["c\u00AD", "প্ল"], // c­
  ["d\u00AC", "ফ্ল"], // d¬
  ["e\u0178", "ব্ব"], // eŸ
  ["e\u00AD", "ব্ল"], // e­
  ["e\u00F8", "ব্ল"], // eø
  ["g\u0153", "ম্ন"], // gœ
  ["\u00A4\u00FA", "ম্প"], // ¤ú
  ["\u00A4^", "ম্ব"], // ¤^
  ["\u00A4\u00A2", "ম্ভ"], // ¤¢
  ["\u00A4\u00A3", "ম্ভ্র"], // ¤£
  ["\u00A4\u00A7", "ম্ম"], // ¤§
  ["j\u00A6", "ল্ব"], // j¦
  ["j\u00A5", "ল্ম"], // j¥
  ["j\u00F8", "ল্ল"], // jø
  ["j\u00AD", "ল্ল"], // j­
  ["k\u0153", "শ্ন"], // kœ
  ["k\u00A6", "শ্ব"], // k¦
  ["k\u00A5", "শ্ম"], // k¥
  ["k\u00F8", "শ্ল"], // kø
  ["k\u00AD", "শ্ল"], // k­
  ["k\u00D6", "শ্র"], // kÖ
  ["k\u00AA", "শ্র"], // kª
  ["k\u00AB", "শ্র"], // k«
  ["\u00AE\u2039", "ষ্ক"], // ®‹
  ["\u00AE\u00FA", "ষ্প"], // ®ú
  ["\u00AE\u00A7", "ষ্ম"], // ®§
  ["\u00AF\u2039", "স্ক"], // ¯‹
  ["\u00AF\u2014", "স্ত"], // ¯—
  ["\u00AF\u00CD", "স্ত"], // ¯Í
  ["\u00AF\u2018", "স্তু"], // ¯‘
  ["\u00AF\u00BF", "স্ত্র"], // ¯¿
  ["\u00AF\u2019", "স্থ"], // ¯’
  ["m\u0153", "স্ন"], // mœ
  ["\u00AF\u00FA", "স্প"], // ¯ú
  ["\u00AF^", "স্ব"], // ¯^
  ["\u00AF\u00A7", "স্ম"], // ¯§
  ["n\u00E8", "হ্ণ"], // nè
  ["n\u00A1", "হ্ব"], // n¡
  ["n\u0178", "হ্ব"], // nŸ
  ["n\u00A6", "হ্ব"], // n¦
  ["n^", "হ্ব"],
  ["n\u00AC", "হ্ল"], // n¬
  ["n\u00A5", "হ্ম"], // n¥

  // Independent Vowels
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
  ["o", "\u09DC"], // ড়
  ["p", "\u09DD"], // ঢ়
  ["q", "\u09DF"], // য়
  ["r", "ৎ"],
  ["s", "ং"],
  ["t", "ঃ"],
  ["u", "ঁ"],

  // Digits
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

  // Kars & Signs (SutonnyMJ Windows-1252 + standard slots)
  ["\u2022", "ঙ্"], // •
  ["v", "া"],
  ["w", "ি"],
  ["x", "ী"],
  ["y", "ু"],
  ["z", "ু"],
  ["\u201C", "ু"], // “
  ["\u2013", "ু"], // –
  ["~", "ূ"],
  ["\u0192", "ূ"], // ƒ
  ["\u201A", "ূ"], // ‚
  ["\u201E\u201E", "ৃ"], // „„
  ["\u201E", "ৃ"], // „
  ["\u2026", "ৃ"], // …
  ["\u2020", "ে"], // †
  ["\u2021", "ে"], // ‡
  ["\u02C6", "ৈ"], // ˆ
  ["\u2030", "ৈ"], // ‰
  ["\u0160", "ৗ"], // Š
  ["|", "।"],
  ["&", "্"],

  // Canonical Single-Byte SutonnyMJ Conjuncts & Half-Forms (0x80–0xFF)
  ["^", "্ব"],
  ["\u2018", "্তু"], // ‘
  ["\u2019", "্থ"], // ’
  ["\u2039", "্ক"], // ‹
  ["\u0152", "্ক্র"], // Œ
  ["\u201D", "চ্"], // ”
  ["\u2014", "্ত"], // —
  ["\u02DC", "দ্"], // ˜
  ["\u2122", "দ্"], // ™
  ["\u0161", "ন্"], // š
  ["\u203A", "ন্"], // ›
  ["\u0153", "্ন"], // œ
  ["\u0178", "্ব"], // Ÿ
  ["\u00A1", "্ব"], // ¡
  ["\u00A2", "্ভ"], // ¢
  ["\u00A3", "্ভ্র"], // £
  ["\u00A4", "ম্"], // ¤
  ["\u00A5", "্ম"], // ¥
  ["\u00A6", "্ব"], // ¦
  ["\u00A7", "্ম"], // §
  ["\u00A8", "্য"], // ¨
  ["\u00A9", "\uE002"], // © -> Reph sentinel (relocated cleanly in rearrangeBijoyToUnicode)
  ["\u00AA", "্র"], // ª
  ["\u00AB", "্র"], // «
  ["\u00AC", "্ল"], // ¬
  ["\u00AD", "্ল"], // ­
  ["\u00AE", "ষ্"], // ®
  ["\u00AF", "স্"], // ¯
  ["\u00B0", "ক্ক"], // °
  ["\u00B1", "ক্ট"], // ±
  ["\u00B2", "ক্ষ্ণ"], // ²
  ["\u00B3", "ক্ত"], // ³
  ["\u00B4", "ক্ম"], // ´
  ["\u00B5", "ক্র"], // µ
  ["\u00B6", "ক্ষ"], // ¶
  ["\u00FF", "ক্ষ"], // ÿ (alternate SutonnyMJ)
  ["\u00B7", "ক্স"], // ·
  ["\u00B8", "গু"], // ¸
  ["\u00B9", "জ্ঞ"], // ¹
  ["\u00BA", "গ্দ"], // º
  ["\u00BB", "গ্ধ"], // »
  ["\u00BC", "ঙ্ক"], // ¼
  ["\u00BD", "ঙ্গ"], // ½
  ["\u00BE", "জ্জ"], // ¾
  ["\u00BF", "্ত্র"], // ¿
  ["\u00C0", "জ্ঝ"], // À
  ["\u00C1", "জ্ঞ"], // Á
  ["\u00C2", "ঞ্চ"], // Â
  ["\u00C3", "ঞ্ছ"], // Ã
  ["\u00C4", "ঞ্জ"], // Ä
  ["\u00C5", "ঞ্ঝ"], // Å
  ["\u00C6", "ট্ট"], // Æ
  ["\u00C7", "ড্ড"], // Ç
  ["\u00C8", "ণ্ট"], // È
  ["\u00C9", "ণ্ঠ"], // É
  ["\u00CA", "ণ্ড"], // Ê
  ["\u00CB", "ত্ত"], // Ë
  ["\u00CC", "ত্থ"], // Ì
  ["\u00CD", "ত্ম"], // Í
  ["\u00CE", "ত্র"], // Î
  ["\u00CF", "দ্দ"], // Ï
  ["\u00D0", "ণ্ড"], // Ð -> ণ্ড (SutonnyMJ.ttf verified)
  ["\u00D1", "-"], // Ñ
  ["\u00D2", "\u201C"], // Ò -> “
  ["\u00D3", "\u201D"], // Ó -> ”
  ["\u00D4", "\u2018"], // Ô -> ‘
  ["\u00D5", "\u2019"], // Õ -> ’
  ["\u00D6", "্র"], // Ö
  ["\u00D7", "দ্ধ"], // ×
  ["\u00D8", "দ্ব"], // Ø
  ["\u00D9", "দ্ম"], // Ù
  ["\u00DA", "ন্ঠ"], // Ú
  ["\u00DB", "ন্ড"], // Û -> ন্ড
  ["\u00DC", "ন্ধ"], // Ü
  ["\u00DD", "ন্স"], // Ý
  ["\u00DE", "প্ট"], // Þ
  ["\u00DF", "প্ত"], // ß
  ["\u00E0", "প্প"], // à
  ["\u00E1", "প্স"], // á
  ["\u00E2", "ব্জ"], // â
  ["\u00E3", "ব্দ"], // ã
  ["\u00E4", "ব্ধ"], // ä
  ["\u00E5", "ভ্র"], // å
  ["\u00E6", "ু"], // æ
  ["\u00E7", "ম্ফ"], // ç
  ["\u00E8", "্ন"], // è
  ["\u00E9", "ল্ক"], // é
  ["\u00EA", "ল্গ"], // ê
  ["\u00EB", "ল্ট"], // ë
  ["\u00EC", "ল্ড"], // ì -> ল্ড
  ["\u00ED", "ল্প"], // í
  ["\u00EE", "ল্ফ"], // î
  ["\u00EF", "শু"], // ï -> শু
  ["\u00F0", "শ্চ"], // ð -> শ্চ
  ["\u00F1", "শ্ছ"], // ñ -> শ্ছ
  ["\u00F2", "ষ্ণ"], // ò -> ষ্ণ
  ["\u00F3", "ষ্ট"], // ó -> ষ্ট
  ["\u00F4", "ষ্ঠ"], // ô -> ষ্ঠ
  ["\u00F5", "ষ্ফ"], // õ -> ষ্ফ
  ["\u00F6", "স্খ"], // ö -> স্খ
  ["\u00F7", "স্ট"], // ÷ -> স্ট
  ["\u00F8", "স্ন"], // ø -> স্ন
  ["\u00F9", "স্ফ"], // ù -> স্ফ
  ["\u00FA", "্প"], // ú -> ্প
  ["\u00FB", "হু"], // û -> হু
  ["\u00FC", "হৃ"], // ü -> হৃ
  ["\u00FD", "হ্ন"], // ý -> হ্ন
  ["\u00FE", "হ্ম"], // þ -> হ্ম
];

const REPH_TOKEN = "\uE002";

function rearrangeBijoyToUnicode(str: string): string {
  // First pass: relocate every Bijoy Reph sentinel (\uE002 from ©) BEFORE the preceding consonant cluster
  // (including any pre-kar that precedes that cluster, e.g. ‡e© -> \uE002‡e -> র্ + ব + ে)
  let pos = 0;
  while (pos < str.length) {
    if (str[pos] === REPH_TOKEN) {
      let j = 0;
      // Allow optional post-kar (া, ী, ু, ূ, ৃ, ৗ) directly before © in traditional Bijoy input (e.g. KZ„©, ev©, ‡cv©)
      if (pos - 1 >= 0 && isBanglaPostKar(str[pos - 1])) {
        j = 1;
      }
      if (pos - j - 1 >= 0 && isBanglaBanjonborno(str[pos - j - 1])) {
        j += 1;
        while (pos - j - 1 >= 0) {
          if (
            isBanglaHalant(str[pos - j - 1]) &&
            pos - j - 2 >= 0 &&
            isBanglaBanjonborno(str[pos - j - 2])
          ) {
            j += 2;
          } else if (
            (str[pos - j - 1] === "\u200D" || str[pos - j - 1] === "\u200C") &&
            pos - j - 2 >= 0 &&
            str[pos - j - 2] === "র"
          ) {
            j += 1;
            break;
          } else {
            break;
          }
        }
        // If a pre-kar sits right before that consonant cluster, include it so Step 2 reorders cleanly
        if (pos - j - 1 >= 0 && isBanglaPreKar(str[pos - j - 1])) {
          j += 1;
        }
      }
      str =
        str.slice(0, pos - j) +
        "র্" +
        str.slice(pos - j, pos) +
        str.slice(pos + 1);
      pos += 2 - 1; // "র্" has length 2, REPH_TOKEN had length 1
      continue;
    }
    pos += 1;
  }

  str = str.replace(/্্/g, "্");

  // Second pass: pre-kar -> post-kar Unicode placement, vowel/nukta ordering
  let i = 0;
  while (i < str.length) {
    // Vowel/Nukta + halant + consonant -> halant + consonant + vowel/nukta
    if (
      i > 0 &&
      str[i] === "্" &&
      (isBanglaKar(str[i - 1]) || isBanglaChandrabindu(str[i - 1])) &&
      i < str.length - 1
    ) {
      str =
        str.slice(0, i - 1) +
        str[i] +
        str[i + 1] +
        str[i - 1] +
        str.slice(i + 2);
    }

    // Move pre-kar (ি, ে, ৈ) after consonant cluster and combine ে+া=ো, ে+ৗ=ৌ
    if (
      i < str.length - 1 &&
      isBanglaPreKar(str[i]) &&
      !isSpace(str[i + 1]) &&
      isBanglaBanjonborno(str[i + 1])
    ) {
      let temp = str.slice(0, i);
      let j = 1;
      while (i + j < str.length - 1 && isBanglaBanjonborno(str[i + j])) {
        if (i + j + 1 < str.length && isBanglaHalant(str[i + j + 1])) {
          j += 2;
        } else if (
          i + j + 2 < str.length &&
          (str[i + j + 1] === "\u200D" || str[i + j + 1] === "\u200C") &&
          isBanglaHalant(str[i + j + 2])
        ) {
          j += 3;
        } else {
          break;
        }
      }
      temp += str.slice(i + 1, i + j + 1);
      let l = 0;
      if (str[i] === "ে" && str[i + j + 1] === "া") {
        temp += "ো";
        l = 1;
      } else if (str[i] === "ে" && str[i + j + 1] === "ৗ") {
        temp += "ৌ";
        l = 1;
      } else {
        temp += str[i];
      }
      temp += str.slice(i + j + l + 1);
      str = temp;
      i += j;
    }

    // Syllable-initial chandrabindu before pre-kar (e.g. wuP / u‡P at word start) moves after consonant+kar
    if (
      str[i] === "ঁ" &&
      (i === 0 || isSpace(str[i - 1]) || !isBanglaBanjonborno(str[i - 1]) && !isBanglaKar(str[i - 1])) &&
      i + 2 < str.length &&
      isBanglaPreKar(str[i + 1]) &&
      isBanglaBanjonborno(str[i + 2])
    ) {
      str = str.slice(0, i) + str.slice(i + 1, i + 3) + "ঁ" + str.slice(i + 3);
      continue;
    }

    // Chandrabindu / nukta should be placed after post-kar
    if (
      i < str.length - 1 &&
      isBanglaNukta(str[i]) &&
      isBanglaPostKar(str[i + 1])
    ) {
      str = str.slice(0, i) + str[i + 1] + str[i] + str.slice(i + 2);
    }

    i += 1;
  }

  return normalizeBengaliUnicode(str);
}

// Known Bijoy words made strictly of ASCII letters (no high-ANSI markers)
const KNOWN_BIJOY_WORDS = new Set([
  // Common lowercase Bijoy words
  "gb", "eb", "ab", "cb", "kb", "mb", "bq", "fq", "gq", "hq", "jq", "kq", "mq", "nq",
  "feb", "kni", "mgq", "djb", "bvg", "fvj", "evsjv", "gvbyl", "wK", "wZb", "mr",
  "ej", "nj", "Kj", "Pj", "Ki", "Mi", "Pi", "Ri", "Zi", "Wi", "Gi", "Ai", "Bi", "Di",
  "Kjg", "Kgj", "Mgb", "Pjb", "Kib", "Rjb", "eqm", "eQi", "bqb", "mKj",
  "ZLb", "hLb", "cVb", "ePb", "Lei", "mei", "Rei", "kei", "Kei", "Dci", "Aci", "Mig", "Kig",
  // Common uppercase-initial / short / mixed-ASCII Bijoy words
  "B", "D", "G",
  "Av", "GK", "GB", "IB", "KB", "WU", "KU", "PU", "MU", "RU",
  "GKB", "KZK", "PUK", "NUK", "KUK", "KLM", "KLMN",
  "Ges", "Ggb", "GLb", "GKU", "Ask", "esk", "grm", "Drm", "Drme", "Zrci",
  "Aemi", "wnRix", "nRiZ", "KzZzeyj", "Avbmvix", "Zzwg", "wRwKi", "Pvi", "wReb", "bZzb", "Zzjbv",
]);

// Words that are valid in BOTH English and Bijoy ASCII (resolved by sentence context)
const AMBIGUOUS_BIJOY_ENGLISH = new Set([
  "a", "I", "A", "is", "me", "he", "my", "am", "ai", "ea", "gb", "kb", "mb", "eb", "ab", "cb",
]);

// Known CamelCase English brands, products, and technical identifiers
const KNOWN_CAMELCASE_ENGLISH = new Set([
  "SutonnyMJ", "LipiKol", "SolaimanLipi", "NotoSans", "PlusJakartaSans",
  "iPad", "iPhone", "iOS", "iMac", "iCloud", "iPod", "iTunes", "iPadOS",
  "macOS", "watchOS", "tvOS", "eBook", "eBay", "eMail",
  "YouTube", "GitHub", "GitLab", "BitBucket", "WhatsApp", "LinkedIn", "TikTok",
  "WordPress", "PowerPoint", "OneDrive", "OneNote", "SharePoint",
  "OpenAI", "ChatGPT", "DeepSeek", "JavaScript", "TypeScript", "NodeJS", "NextJS",
  "ReactJS", "VueJS", "TailwindCSS", "FontFace", "WebApp", "AppStore", "PlayStore",
  "GooglePlay", "LocalStorage", "IndexedDB", "OpenGraph",
]);

// High-frequency English words that never conflict with valid standalone Bijoy words
const COMMON_ENGLISH_WORDS = new Set([
  "an", "as", "at", "be", "by", "do", "go", "hi", "if", "in", "it", "no", "of", "ok", "on", "or",
  "pm", "so", "to", "up", "us", "we",
  "all", "and", "any", "app", "are", "ask", "bad", "bar", "big", "box", "but", "buy", "can", "cut", "day",
  "did", "end", "far", "few", "fix", "for", "fun", "get", "got", "had", "has", "her", "him", "his",
  "hot", "how", "hub", "its", "job", "key", "let", "low", "mac", "man", "map", "may", "new", "not", "now", "off",
  "old", "one", "our", "out", "own", "pan", "pdf", "pin", "put", "ran", "red", "run", "saw", "say", "see",
  "set", "she", "six", "tab", "tag", "ten", "the", "too", "top", "try", "two", "url", "use", "via", "was", "way", "web", "who",
  "why", "win", "yes", "yet", "you",
  "also", "arab", "auto", "back", "best", "blog", "blur", "bold", "book", "both", "call", "card",
  "case", "chat", "city", "code", "come", "copy", "cost", "ctrl", "dark", "data", "date", "docs", "does",
  "done", "down", "docx", "drop", "each", "easy", "edge", "edit", "else", "even", "ever", "face", "fast",
  "file", "fill", "find", "fine", "fire", "font", "form", "four", "free", "from", "full", "game",
  "give", "good", "grid", "grow", "hand", "hard", "have", "head", "help", "here", "hero", "high", "home", "host",
  "hour", "html", "http", "icon", "idea", "info", "into", "ipad", "item", "java", "join", "json", "just", "keep",
  "kind", "know", "last", "late", "left", "less", "life", "like", "line", "link", "list", "live",
  "load", "logo", "long", "look", "loop", "love", "made", "mail", "main", "make", "many", "mark", "menu", "meta",
  "mode", "mono", "more", "most", "move", "much", "must", "name", "near", "need", "news", "next", "nice",
  "none", "note", "noto", "only", "open", "over", "page", "pair", "part", "pass", "past", "path", "play",
  "plus", "post", "push", "read", "real", "rest", "rich", "room", "rule", "safe", "said", "same", "sans",
  "save", "scan", "seen", "self", "send", "sent", "shop", "show", "side", "sign", "site", "size",
  "slow", "soft", "some", "soon", "sort", "star", "step", "stop", "such", "sure", "swap", "tabs", "take", "talk",
  "team", "tell", "term", "test", "text", "than", "that", "them", "then", "they", "this", "time",
  "tool", "true", "turn", "type", "unit", "used", "user", "very", "view", "vite", "wait", "want", "warm",
  "week", "well", "went", "were", "what", "when", "will", "with", "word", "work", "year", "your",
  "zero", "zoom",
  "about", "after", "again", "along", "among", "apple", "apply", "arabic", "audio", "bangla",
  "below", "bijoy", "black", "blank", "brave", "build", "button", "cache", "check", "chrome", "clean", "clear", "click", "close", "cloud",
  "color", "costs", "could", "cover", "drive", "email", "empty", "english", "enter", "error",
  "every", "excel", "files", "first", "focus", "fonts", "found", "frame", "front", "github", "gmail",
  "google", "great", "group", "guide", "hello", "hindi", "house", "https", "image", "index", "input", "install",
  "issue", "large", "later", "learn", "light", "lines", "links", "linux", "local", "login", "media", "modal", "money",
  "month", "music", "never", "night", "notes", "number", "office", "often", "online", "opera", "order",
  "other", "output", "pages", "paper", "paste", "phone", "photo", "pixel", "place", "plain", "point", "power",
  "press", "price", "print", "quick", "radio", "react", "ready", "right", "round", "safari", "scale", "scene",
  "score", "screen", "search", "serif", "server", "share", "sheet", "short", "shown", "since", "slide", "small", "smart", "sound",
  "space", "speed", "start", "state", "still", "store", "story", "study", "style", "table", "tablet", "thank",
  "their", "there", "these", "theme", "thing", "think", "those", "three", "times", "title", "today", "tools",
  "total", "touch", "track", "train", "trend", "under", "unicode", "until", "update", "upload",
  "using", "value", "version", "video", "voice", "watch", "water", "where", "which", "while", "white",
  "view", "views", "viewer", "review", "preview", "overview", "weight", "height",
  "whole", "whose", "window", "windows", "words", "works", "world", "would", "write", "wrong", "years",
  "yellow", "young", "youtube", "facebook", "whatsapp", "instagram", "twitter", "telegram", "linkedin",
  "ctrl", "alt", "esc", "cmd", "fn", "pgup", "pgdn",
  "iphone", "ios", "imac", "icloud", "macos", "pwa", "seo",
  "android", "desktop", "browser", "shortcut", "shortcuts", "converter", "utilities", "utility",
  "scratchpad", "typography", "standalone", "beforeinstallprompt", "manifest", "offline", "worker",
  "download", "export", "import", "feature", "features", "default", "custom", "layout", "header",
  "banner", "footer", "pinned", "favorite", "favorites", "filter", "toggle", "classic", "modern",
  "bengali", "persian", "urdu", "farsi", "sanskrit", "islam", "islamic", "muslim", "hijri",
  "ramadan", "quran", "hadith", "dhaka", "bangladesh", "chattogram", "chittagong", "rajshahi",
  "khulna", "sylhet", "barishal", "rangpur", "mymensingh", "microsoft", "samsung", "firefox",
  "ubuntu", "python", "tailwind", "firebase", "vercel", "netlify", "supabase", "typescript",
  "javascript", "sutonnymj", "kalpurush", "nikosh", "solaimanlipi", "vrinda",
  "jazz", "buzz", "fizz", "puzzle", "pizza", "dizzy", "fuzzy",
]);

function isCommonEnglishWord(core: string): boolean {
  const lower = core.toLowerCase();
  if (COMMON_ENGLISH_WORDS.has(lower)) return true;
  if (/^(?:[a-z]+|[A-Z][a-z]+)$/.test(core) && lower.length >= 4) {
    if (lower.endsWith("s") && COMMON_ENGLISH_WORDS.has(lower.slice(0, -1))) return true;
    if (lower.endsWith("es") && COMMON_ENGLISH_WORDS.has(lower.slice(0, -2))) return true;
    if (
      lower.endsWith("ed") &&
      (COMMON_ENGLISH_WORDS.has(lower.slice(0, -2)) || COMMON_ENGLISH_WORDS.has(lower.slice(0, -1)))
    ) {
      return true;
    }
    if (
      lower.endsWith("ing") &&
      (COMMON_ENGLISH_WORDS.has(lower.slice(0, -3)) ||
        COMMON_ENGLISH_WORDS.has(lower.slice(0, -3) + "e"))
    ) {
      return true;
    }
    if (
      lower.endsWith("er") &&
      (COMMON_ENGLISH_WORDS.has(lower.slice(0, -2)) || COMMON_ENGLISH_WORDS.has(lower.slice(0, -1)))
    ) {
      return true;
    }
    if (lower.endsWith("ly") && COMMON_ENGLISH_WORDS.has(lower.slice(0, -2))) return true;
  }
  return false;
}

const KNOWN_2_LETTER_ACRONYMS = new Set([
  "AI", "UI", "UX", "HD", "OK", "TV", "PC", "OS", "IP", "ID", "HR", "PR", "IT", "CS",
  "DB", "QA", "CV", "PM", "AM", "US", "UK", "UN", "EU", "BD", "KB", "MB", "GB", "TB",
  "PX", "EM", "VR", "AR", "ML", "DL", "JS", "TS", "CI", "CD", "VS", "FX", "FM", "AC",
  "DC", "UV", "IR", "IQ", "EQ", "DJ", "HP", "LG", "AD", "BC", "MS", "SW", "IO", "FN",
]);

type TokenClass = "preserve" | "neutral" | "bijoy" | "ambiguous" | "ambiguous_bijoy" | "number";

function hasImpossibleBijoyEnglishPattern(core: string): boolean {
  // Mixed-case tokens with internal uppercase (like wnRix, nRiZ, KzZzeyj, wRwKi) are Bijoy unless matched earlier as CamelCase English
  if (/[a-z][A-Z]/.test(core)) {
    return false;
  }

  const lower = core.toLowerCase();
  if (/w$/.test(lower)) return true; // Bijoy 'w' (ি) never ends a word
  if (/^[oprstuxyz]/.test(core)) return true; // ড়, ঢ়, ৎ, ং, ঃ, ঁ, ী, ু never start a Bijoy word
  // Case-sensitive: only lowercase r (ৎ) / t (ঃ) before vowels is impossible in Bijoy; uppercase R (জ) / T (ঞ) + vowel (like nRiZ) is valid Bijoy
  if (/[rt][aeiouy]/.test(core)) return true;
  if (/^[^vwxyA]*u/.test(core)) return true; // ঁ without preceding vowel/kar
  // Double identical lowercase letters (excluding initial uppercase boundary & zz which is ত+ু in Bijoy like Zzwg/KzZzeyj)
  if (
    /^(?:[A-Z]?[a-z]+)$/.test(core) &&
    /(bb|cc|dd|ff|gg|kk|ll|mm|nn|pp|rr|ss|tt)/.test(core.slice(1))
  ) {
    return true;
  }
  if (
    /(oo|ee|ou|au|ui|io|oa|oi|ue|eu|qu|th|ph|tion|sion|ment|ness|able|ible|ous|ful|less|ance|ence|ight|ough|ould|version|window)/.test(
      lower
    )
  ) {
    return true;
  }
  // Scoped digraphs/suffixes that avoid valid Bijoy sequences like Dckg (ck), whwb (wh), mshg (sh), Achk (ch), ingvb (ing)
  if (/([aeiou]ck|^ck)/.test(lower)) return true;
  if (/^[Ww]h[aeiouy]/.test(core)) return true;
  if (/(^sh[aeiouy]|[aeiou]sh)/.test(lower)) return true;
  if (/(^ch[aeiouy]|[aeiou]ch($|[aeiouesd]|ing)|[nr]ch$)/.test(lower)) return true;
  if (lower.length >= 5 && /ing(s|ly)?$/.test(lower)) return true;
  // Exclude ix$/ox$/ax$ which occur naturally in Bijoy (ix = রী like wnRix/Avbmvix, ox = ড়ী, ax = ধী)
  if (/(?:[aeou]x[tpca]|ex$|ux$)/.test(lower)) return true;
  // Case-sensitive wr/wo (avoid matching Bijoy wR... like wRwKi/wReb or wu... like wumwo)
  if (/^[Ww]r[aeiouy]/.test(core)) return true;
  return false;
}

function isUrlOrEmailToken(token: string): boolean {
  if (BIJOY_MARKER_REGEX.test(token)) return false;
  const trimmed = token.replace(/^[("'[{<]+|[)"'\]}>.,;:!?|]+$/g, "");
  if (!trimmed) return false;
  if (/^(https?:\/\/|ftp:\/\/|www\.)\S+$/i.test(trimmed)) return true;
  if (/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/i.test(trimmed)) return true;
  if (
    /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*\.(com|org|net|edu|gov|io|bd|info|co|app|dev|ai|me|uk|in|us|ca|de|fr|jp|pdf|docx|xlsx|pptx|txt|csv|json|xml|html|css|js|ts|tsx|jsx|png|jpg|jpeg|webp|svg|gif|ico|avif|mp3|mp4|zip|webmanifest|ttf|otf|woff|woff2|md|yml|yaml|env|log|sql|py|java|kt|go|rs)(\/[^\s]*)?$/i.test(
      trimmed
    )
  ) {
    return true;
  }
  return false;
}

function classifyAlphaNumericCore(core: string): TokenClass {
  // Single lowercase ASCII letters (e.g. "e" in e-mail, "t" in t-shirt) are not standalone Bijoy words
  if (/^[a-z]$/.test(core)) {
    return "ambiguous";
  }

  // Mixed digits + letters like 1080p, 4K, MP4, H264, v2, 192x192
  if (/[0-9]/.test(core) && /[A-Za-z]/.test(core)) {
    return "preserve";
  }

  if (/^[0-9]+$/.test(core)) {
    return "number";
  }

  if (AMBIGUOUS_BIJOY_ENGLISH.has(core)) {
    return "ambiguous";
  }

  if (KNOWN_BIJOY_WORDS.has(core)) {
    return "bijoy";
  }

  if (isCommonEnglishWord(core)) {
    return "preserve";
  }

  if (KNOWN_CAMELCASE_ENGLISH.has(core)) {
    return "preserve";
  }

  // Split CamelCase English identifiers whose parts are all known English words (e.g. InstallApp, DarkMode)
  if (/[a-z][A-Z]/.test(core)) {
    const camelParts = core.split(/(?=[A-Z])/);
    if (
      camelParts.length >= 2 &&
      camelParts.every((p) => p.length >= 2 && isCommonEnglishWord(p))
    ) {
      return "preserve";
    }
    return "bijoy";
  }

  if (/^[A-Z]{2}$/.test(core)) {
    return KNOWN_2_LETTER_ACRONYMS.has(core) ? "preserve" : "bijoy";
  }

  if (/^[A-Z]{3,}$/.test(core)) {
    return "preserve";
  }

  if (core.length >= 2 && hasImpossibleBijoyEnglishPattern(core)) {
    return "preserve";
  }

  if (/^(?:[A-Z][a-z]{2,}|[a-z]{3,})$/.test(core)) {
    return "ambiguous_bijoy";
  }

  return "bijoy";
}

function classifyBijoyToken(token: string): TokenClass {
  // Standalone symbols, bullets, dashes stay untouched without counting as English neighbors
  if (/^[\u2013\u2014\u2022\u25E6\u25AA\u25CF\u2023·\-/]+$/.test(token)) {
    return "neutral";
  }

  // URLs & emails checked BEFORE & / _ / ~ / | checks (query params & usernames use them)
  if (isUrlOrEmailToken(token)) {
    return "preserve";
  }

  const hasCoreBijoyMarkers = BIJOY_CORE_MARKER_REGEX.test(token);
  const hasAnyBijoyMarkers = BIJOY_MARKER_REGEX.test(token);

  // Numbers & currency/time/version/range tokens (e.g. 11., 2020–2026, $99.99, (100%))
  if (
    /^[$€£¥৳+\-*/=(("'[{<\u201C\u2018]*[0-9]+([.,:/%\u2013\u2014-][0-9]+)*[%)"'\]}> \u201D\u2019.,;:!?]*$/.test(
      token
    )
  ) {
    return "number";
  }

  // Preserve non-Latin, non-Bijoy Unicode scripts (Arabic, Persian, Urdu, Hindi, Unicode Bengali, CJK, Emoji, etc.)
  if (
    !hasCoreBijoyMarkers &&
    /[^\u0000-\u007F]/.test(token) &&
    !/[A-Za-z&_`~|]/.test(token)
  ) {
    return "neutral";
  }

  // Definite Bijoy tokens contain core high-ANSI markers or Bijoy symbols (&, _, `, ~, |)
  if (hasCoreBijoyMarkers || /[&_`~|]/.test(token)) {
    return "bijoy";
  }

  // Strip outer quotes/brackets/typographic punctuation so “Hello”, wait…, «word», it’s preserve cleanly
  const core = token.replace(
    /^[("'[{<\u201C\u2018\u00AB.,;:!?]+|[)"'\]}> \u201D\u2019\u00BB\u2026.,;:!?]+$/g,
    ""
  );
  if (!core) return "neutral";

  // Apostrophe English contractions/possessives including curly ’ (don’t, it’s, user’s)
  if (/^[A-Za-z]+['\u2018\u2019][A-Za-z]+$/.test(core)) {
    return "preserve";
  }

  // If token still contains typographic Bijoy-overlap chars internally (e.g. i“c, ”Q, ¯—i, •¶)
  if (hasAnyBijoyMarkers && !/^[A-Za-z0-9'/-]+$/.test(core)) {
    return "bijoy";
  }
  if (!/^[A-Za-z0-9'/-]+$/.test(core)) {
    return "preserve";
  }

  // Hyphenated / slash-separated tokens (e.g. Pvi-I, -Gi, 1971-Gi, zoom-in, A-Z, Install/Open)
  if (core.includes("-") || core.includes("/")) {
    if (/^(?:[A-Z]-[A-Z]|[a-z]-[a-z])$/.test(core)) {
      return "preserve";
    }
    const subParts = core.split(/[-/]/).filter(Boolean);
    if (subParts.length === 0) return "neutral";
    const subClasses = subParts.map((part) => classifyAlphaNumericCore(part));
    if (subClasses.some((c) => c === "bijoy")) return "bijoy";
    if (subClasses.some((c) => c === "preserve")) return "preserve";
    if (subClasses.some((c) => c === "ambiguous_bijoy")) return "ambiguous_bijoy";
    if (subClasses.every((c) => c === "number")) return "number";
    return "ambiguous";
  }

  return classifyAlphaNumericCore(core);
}

const RANGE_DASH_TOKEN = "\uE003";
const BULLET_TOKEN = "\uE004";

function convertPureBijoyRun(segment: string): string {
  if (!segment || segment === "·") return segment;
  let text = segment;

  // Protect numeric range dashes (e.g. 2020–2026) from SutonnyMJ – -> ু collision
  text = text.replace(/([0-9])\u2013([0-9])/g, `$1${RANGE_DASH_TOKEN}$2`);
  // Protect leading bullet • attached without space to non-velar words (e.g. •cÖ_g)
  text = text.replace(/^\u2022(?![KLNM\u00B6\u00FFg])/, BULLET_TOKEN);

  for (const [k, v] of BIJOY_PRE_REPLACEMENTS) {
    if (text.includes(k)) {
      text = text.split(k).join(v);
    }
  }

  let remaining = text;
  let converted = "";

  while (remaining.length > 0) {
    let matched = false;
    for (const [key, val] of BIJOY_TO_UNICODE_ENTRIES) {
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

  return rearrangeBijoyToUnicode(converted)
    .split(RANGE_DASH_TOKEN)
    .join("\u2013")
    .split(BULLET_TOKEN)
    .join("\u2022");
}

function convertBijoySegment(segment: string): string {
  if (!segment || segment === "·") return segment;
  if (!UNICODE_BENGALI_REGEX.test(segment)) {
    return convertPureBijoyRun(segment);
  }
  // Keep already-Unicode Bengali runs untouched while converting surrounding Bijoy ANSI/punctuation (e.g. ইতিহাস|)
  return segment
    .split(/([\u0980-\u09FF\u200C\u200D]+)/)
    .map((part) => {
      if (!part) return "";
      return UNICODE_BENGALI_REGEX.test(part)
        ? normalizeBengaliUnicode(part)
        : convertPureBijoyRun(part);
    })
    .join("");
}

function resolveBijoyTokens(
  text: string
): Array<{ part: string; action: "ws" | "bijoy" | "preserve" }> {
  const parts = text.split(/(\s+)/);
  const classes = parts.map((part) => {
    if (!part || /^\s+$/.test(part)) return null;
    return classifyBijoyToken(part);
  });

  const hasAnyStrongBijoy = classes.some((c) => c === "bijoy");

  return parts.map((part, idx) => {
    const cls = classes[idx];
    if (!cls) return { part, action: "ws" };
    if (cls === "preserve" || cls === "neutral") return { part, action: "preserve" };
    if (cls === "bijoy") return { part, action: "bijoy" };

    // Context resolution for "ambiguous", "ambiguous_bijoy", and "number" tokens
    let englishNeighbors = 0;
    let bijoyNeighbors = 0;
    let immediateLeft: TokenClass | null = null;
    let immediateRight: TokenClass | null = null;

    // Scan backward up to 3 non-neutral, non-number tokens on the same line
    let seen = 0;
    for (let k = idx - 1; k >= 0 && seen < 3; k--) {
      if (/[\r\n]/.test(parts[k])) break;
      const c = classes[k];
      if (!c) continue;
      if (c === "neutral") {
        if (seen > 0) break;
        continue;
      }
      if (c === "number") continue;
      if (immediateLeft === null) immediateLeft = c;
      seen++;
      if (c === "preserve") englishNeighbors++;
      else if (c === "bijoy") bijoyNeighbors++;
    }

    // Scan forward up to 3 non-neutral, non-number tokens on the same line
    seen = 0;
    for (let k = idx + 1; k < parts.length && seen < 3; k++) {
      if (/[\r\n]/.test(parts[k])) break;
      const c = classes[k];
      if (!c) continue;
      if (c === "neutral") {
        if (seen > 0) break;
        continue;
      }
      if (c === "number") continue;
      if (immediateRight === null) immediateRight = c;
      seen++;
      if (c === "preserve") englishNeighbors++;
      else if (c === "bijoy") bijoyNeighbors++;
    }

    if (cls === "number") {
      if (!hasAnyStrongBijoy) return { part, action: "preserve" };
      if (/[$€£¥]/.test(part)) return { part, action: "preserve" };
      if (immediateLeft === "preserve" && immediateRight !== "bijoy") {
        return { part, action: "preserve" };
      }
      if (englishNeighbors > bijoyNeighbors) return { part, action: "preserve" };
      if (englishNeighbors > 0 && /[.:/%+\u2013\u2014-]/.test(part)) {
        return { part, action: "preserve" };
      }
      return { part, action: "bijoy" };
    }

    if (cls === "ambiguous_bijoy") {
      if (englishNeighbors > bijoyNeighbors) {
        return { part, action: "preserve" };
      }
      return { part, action: "bijoy" };
    }

    // cls === "ambiguous" (e.g. is, me, a, I, my, he, am)
    if (immediateLeft === "bijoy" && immediateRight === "bijoy") {
      return { part, action: "bijoy" };
    }
    if (bijoyNeighbors > englishNeighbors && bijoyNeighbors > 0) {
      return { part, action: "bijoy" };
    }
    return { part, action: "preserve" };
  });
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

  return resolveBijoyTokens(cleanedInput)
    .map(({ part, action }) => (action === "bijoy" ? convertBijoySegment(part) : part))
    .join("");
}

// ============================================================================
// 2. CANONICAL UNICODE BENGALI -> BIJOY (SutonnyMJ ANSI) ENGINE
// ============================================================================

/**
 * Longest-first canonical Avro/Bijoy SutonnyMJ Unicode -> ANSI map.
 * Note: Exact ANSI codepoints for SutonnyMJ.ttf:
 * - ল্ড -> ì, ন্ন -> bœ, রু -> i“, রূ -> iƒ, শু -> ï, গু -> ¸, হু -> û
 * - ন্ড -> Û, ন্ট -> ›U, ন্ত -> š—, ন্ত্র -> š¿, ন্ধ -> Ü
 * - স্ক্র -> ¯Œ, ক্ষ -> ¶, জ্ঞ -> Á, চ্ছ -> ”Q, ণ্ড -> Ê, ঙ্ক -> ¼, ক্স -> ·
 */
const UNICODE_TO_BIJOY_MAP: Array<[string, string]> = [
  // Multi-consonant clusters & special r+j-fala forms (longest first)
  ["র\u200D্য", "i¨"], // র‍্য (ZWJ)
  ["র\u200C্য", "i¨"], // র‌্য (ZWNJ)
  ["্র্য", "Ö¨"],
  ["চ্ছ্ব", "”Q¡"],
  ["ক্ষ্ম", "ÿ¥"],
  ["ক্ষ্ণ", "²"],
  ["ষ্ক্র", "®Œ"],
  ["স্ক্র", "¯Œ"],
  ["ম্ভ্র", "¤£"],
  ["ন্ত্ব", "šÍ¡"],
  ["স্ত্ব", "¯Í¡"],
  ["জ্জ্ব", "¾¡"],
  ["গ্রু", "MÖæ"],
  ["দ্রু", "`ªæ"],
  ["ভ্রু", "åæ"],
  ["প্রু", "cÖæ"],
  ["ব্রু", "eªæ"],
  ["শ্রু", "kÖæ"],
  ["ঙ্ক্ষ", "•ÿ"],
  ["ঙ্ক", "¼"],
  ["ঙ্খ", "•L"],
  ["ঙ্গ", "½"],
  ["ঙ্ঘ", "•N"],
  ["চ্চ", "”P"],
  ["চ্ছ", "”Q"],
  ["চ্ঞ", "”T"],
  ["ঘ্ন", "Nœ"],
  ["জ্জ", "¾"],
  ["জ্ঝ", "À"],
  ["জ্ঞ", "Á"],
  ["জ্ব", "R¡"],
  ["ঞ্চ", "Â"],
  ["ঞ্ছ", "Ã"],
  ["ঞ্জ", "Ä"],
  ["ঞ্ঝ", "Å"],
  ["ট্ট", "Æ"],
  ["ট্ব", "U¡"],
  ["ট্ম", "U¥"],
  ["ড্ড", "Ç"],
  ["ণ্ট", "È"],
  ["ণ্ঠ", "É"],
  ["ণ্ড", "Ð"],
  ["ণ্ণ", "Yœ"],
  ["ণ্ম", "Y¥"],
  ["ণ্ব", "Y^"],
  ["ত্ত্ব", "Ë¡"],
  ["ত্ত", "Ë"],
  ["ত্থ", "Ì"],
  ["ত্ন", "Zœ"],
  ["ত্ম", "Z¥"],
  ["ত্ব", "Z¡"],
  ["ত্র", "Î"],
  ["থ্ব", "_¡"],
  ["দ্গ", "˜M"],
  ["দ্ঘ", "˜N"],
  ["দ্দ", "Ï"],
  ["দ্ধ", "×"],
  ["দ্ব", "Ø"],
  ["দ্ভ্র", "™¢Ö"],
  ["দ্ভ", "™¢"],
  ["দ্ম", "Ù"],
  ["ধ্ব", "aŸ"],
  ["ধ্ম", "a¥"],
  ["ন্ট", "›U"],
  ["ন্ঠ", "Ú"],
  ["ন্ড", "Û"],
  ["ন্ত্র", "š¿"],
  ["ন্তু", "š‘"],
  ["ন্ত", "šÍ"],
  ["ন্থ", "š’"],
  ["ন্দ্ব", "›Ø"],
  ["ন্দ্র", "›`ª"],
  ["ন্দ", "›`"],
  ["ন্ধ", "Ü"],
  ["ন্ন", "bœ"],
  ["ন্ব", "š^"],
  ["ন্ম", "b¥"],
  ["ন্স", "Ý"],
  ["প্ট", "Þ"],
  ["প্ত", "ß"],
  ["প্ন", "cœ"],
  ["প্প", "à"],
  ["প্ল", "cø"],
  ["প্স", "á"],
  ["ফ্ল", "d¬"],
  ["ব্জ", "â"],
  ["ব্দ", "ã"],
  ["ব্ধ", "ä"],
  ["ব্ব", "eŸ"],
  ["ব্ল", "eø"],
  ["ব্র", "eª"],
  ["ভ্র", "å"],
  ["দ্র", "`ª"],
  ["হ্র", "nª"],
  ["ম্ন", "gœ"],
  ["ম্প", "¤ú"],
  ["ম্ফ", "ç"],
  ["ম্ব", "¤^"],
  ["ম্ভ", "¤¢"],
  ["ম্ম", "¤§"],
  ["ম্ল", "¤ø"],
  ["ল্ক", "é"],
  ["ল্গ", "ê"],
  ["ল্ট", "ë"],
  ["ল্ড", "ì"],
  ["ল্প", "í"],
  ["ল্ফ", "î"],
  ["ল্ব", "j¦"],
  ["ল্ম", "j¥"],
  ["ল্ল", "jø"],
  ["শ্চ", "ð"],
  ["শ্ছ", "ñ"],
  ["শ্ন", "kœ"],
  ["শ্ব", "k¦"],
  ["শ্ম", "k¥"],
  ["শ্ল", "kø"],
  ["শ্র", "kÖ"],
  ["ষ্ক", "®‹"],
  ["ষ্ট", "ó"],
  ["ষ্ঠ", "ô"],
  ["ষ্ণ", "ò"],
  ["ষ্প", "®ú"],
  ["ষ্ফ", "õ"],
  ["ষ্ম", "®§"],
  ["স্ক", "¯‹"],
  ["স্ট", "÷"],
  ["স্খ", "ö"],
  ["স্ত্র", "¯¿"],
  ["স্তু", "¯‘"],
  ["স্ত", "¯Í"],
  ["স্থ", "¯’"],
  ["স্ন", "mœ"],
  ["স্প", "¯ú"],
  ["স্ফ", "ù"],
  ["স্ব", "¯^"],
  ["স্ম", "¯§"],
  ["স্ল", "¯ø"],
  ["হ্ণ", "nè"],
  ["হ্ব", "n¡"],
  ["হ্ন", "ý"],
  ["হ্ম", "þ"],
  ["হ্ল", "n¬"],
  ["হৃ", "ü"],
  ["ক্ক", "°"],
  ["ক্ট", "±"],
  ["ক্ত", "³"],
  ["ক্ব", "K¡"],
  ["ক্র", "µ"],
  ["ক্ল", "K¬"],
  ["ক্ষ", "ÿ"],
  ["ক্স", "·"],
  ["গ্ধ", "»"],
  ["গ্ন", "Mœ"],
  ["গ্ম", "M¥"],
  ["গ্ব", "M¡"],
  ["গ্ল", "Mø"],

  // Consonant + u/U special SutonnyMJ ligatures (must precede base consonant + ু)
  ["গু", "¸"],
  ["রু", "iæ"],
  ["রূ", "iƒ"],
  ["শু", "ï"],
  ["হু", "û"],

  // Reph & Fala forms
  ["র্", "©"],
  ["্র", "Ö"],
  ["্য", "¨"],

  // Independent Vowels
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

  // Vowel Signs & Hasanta
  ["া", "v"],
  ["ি", "w"],
  ["ী", "x"],
  ["ু", "y"],
  ["ূ", "~"],
  ["ৃ", "„"],
  ["ে", "‡"],
  ["ৈ", "‰"],
  ["ৗ", "Š"],
  ["্", "&"],

  // Bengali Punctuation & Digits (English letters A-Z, a-z and ASCII 0-9 stay untouched)
  ["॥", "\\\\"],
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

/**
 * Protect bullets (•, ◦, ▪, ●, ‣) and dashes (—, –) before SutonnyMJ encoding
 * so they never display as Bengali glyphs (ঙ, ড়, ু, ত্ত) in SutonnyMJ.
 * Smart quotes map to SutonnyMJ curly quote slots (Ò, Ó, Ô, Õ).
 */
function sanitizePunctuationForBijoy(text: string): string {
  return text
    .replace(/[\u2014\u2013]/g, "-")
    .replace(/[\u2022\u25E6\u25AA\u25CF\u2023]/g, "-")
    .replace(/\u201C/g, "\u00D2") // “ -> Ò
    .replace(/\u201D/g, "\u00D3") // ” -> Ó
    .replace(/\u2018/g, "\u00D4") // ‘ -> Ô
    .replace(/\u2019/g, "\u00D5"); // ’ -> Õ
}

function rearrangeUnicodeToBijoy(input: string): string {
  let str = sanitizePunctuationForBijoy(normalizeBengaliUnicode(input))
    .replace(/ো/g, "ো")
    .replace(/ৌ/g, "ৌ");

  // Pass 1: Replace every genuine Reph (র + ্ not preceded by ্/ZWJ/ZWNJ, followed by joinable consonant)
  // with REPH_TOKEN so pre-kar movement and consecutive Rephs (e.g. পুনর্নির্মাণ, অন্তর্বর্তী) never collide.
  let marked = "";
  for (let i = 0; i < str.length; i++) {
    if (
      i + 2 < str.length &&
      str[i] === "র" &&
      isBanglaHalant(str[i + 1]) &&
      !isBanglaHalant(str[i - 1] ?? "") &&
      str[i - 1] !== "\u200D" &&
      str[i - 1] !== "\u200C" &&
      isJoinableConsonant(str[i + 2])
    ) {
      marked += REPH_TOKEN;
      i += 1; // Skip ্
    } else {
      marked += str[i];
    }
  }
  str = marked;

  // Pass 2: Move every pre-kar (ি, ে, ৈ) before its consonant cluster (stopping cleanly at REPH_TOKEN / barrier)
  let barrier = 0;
  for (let i = 0; i < str.length; i++) {
    if (isBanglaPreKar(str[i])) {
      let j = 1;
      while (i - j >= 0 && isJoinableConsonant(str[i - j])) {
        if (i - j <= barrier) break;
        if (i - j - 1 >= 0 && isBanglaHalant(str[i - j - 1])) {
          j += 2;
        } else if (
          i - j - 2 >= 0 &&
          (str[i - j - 1] === "\u200D" || str[i - j - 1] === "\u200C") &&
          str[i - j - 2] === "র"
        ) {
          j += 2;
          break;
        } else {
          break;
        }
      }
      if (
        i - j - 1 >= 0 &&
        (str[i - j] === "\u200D" || str[i - j] === "\u200C") &&
        str[i - j - 1] === "র"
      ) {
        j += 1;
      }

      str =
        str.slice(0, i - j) +
        str[i] +
        str.slice(i - j, i) +
        str.slice(i + 1);
      barrier = i + 1;
    }
  }

  // Pass 3: Move each REPH_TOKEN after its target (preKar?) + consonant cluster C(্C)* and restore "র্"
  let pos = 0;
  while (pos < str.length) {
    if (str[pos] === REPH_TOKEN) {
      let targetEnd = pos + 1;
      if (targetEnd < str.length && isBanglaPreKar(str[targetEnd])) {
        targetEnd += 1;
      }
      if (targetEnd < str.length && isJoinableConsonant(str[targetEnd])) {
        targetEnd += 1;
        while (
          targetEnd + 1 < str.length &&
          isBanglaHalant(str[targetEnd]) &&
          isJoinableConsonant(str[targetEnd + 1])
        ) {
          targetEnd += 2;
        }
      }
      str =
        str.slice(0, pos) +
        str.slice(pos + 1, targetEnd) +
        "র্" +
        str.slice(targetEnd);
      pos = targetEnd + 1;
    } else {
      pos += 1;
    }
  }

  return str;
}

// Zero/one-width combining marks in SutonnyMJ.ttf that attach below/above a base consonant
// without advancing cursor position or breaking the base consonant's top-right matra serif.
const BIJOY_ZERO_ADV_SUFFIXES = new Set([
  "y", "z", "~", "\u0192", "\u201A", "\u201E", "\u2026", "u",
  "\u00A9", "\u00D6", "\u00AA", "\u00AB", "\u00A1", "^", "\u00A6",
  "\u00F8", "\u00AC", "\u0153", "\u00A3", "\u00A2", "\u00CD", "\u00E8", "\u00BF",
]);

// SutonnyMJ glyphs whose contour has a top-right horizontal matra serif extending to/past advanceWidth
const BIJOY_WITH_RIGHT_MATRA = new Set([
  "A", "B", "C", "D", "E", "F", "K", "L", "M", "N", "P", "Q", "R", "S",
  "U", "V", "W", "X", "Y", "Z", "_", "`", "a", "b", "c", "d", "e", "f",
  "g", "h", "i", "j", "k", "l", "m", "n", "o", "p", "q", "v", "w", "x",
  "\u00A8", "\u2022", "\u201D", "\u0161", "\u203A", "\u00AF", "\u00A4",
  "\u02DC", "\u2122", "\u00AE", "\u00FA",
  "\u00B0", "\u00B1", "\u00B2", "\u00B3", "\u00B4", "\u00B5", "\u00B6",
  "\u00FF", "\u00B7", "\u00B9", "\u00BA", "\u00BB", "\u00BC", "\u00BD",
  "\u00BE", "\u00C0", "\u00C1", "\u00C6", "\u00C7", "\u00C8", "\u00C9",
  "\u00CB", "\u00CC", "\u00CE", "\u00CF", "\u00D7", "\u00D8", "\u00D9",
  "\u00DA", "\u00DB", "\u00DC", "\u00DD", "\u00DE", "\u00DF", "\u00E0",
  "\u00E1", "\u00E2", "\u00E3", "\u00E4", "\u00E5", "\u00E7", "\u00E9",
  "\u00EA", "\u00EB", "\u00EC", "\u00ED", "\u00EE", "\u00F0", "\u00F1",
  "\u00F3", "\u00F4", "\u00F5", "\u00F6", "\u00F7", "\u00F9", "\u00FB",
  "\u00FC", "\u00FD", "\u00FE",
]);

// SutonnyMJ glyphs whose contour has a top-left matra stub (xMin <= -20 at y=505..570)
// that connects cleanly with ‡ / ‰ without colliding into open-top or ardha-matra glyphs
const BIJOY_WITH_LEFT_MATRA = new Set([
  "K", "N", "P", "Q", "R", "S", "U", "V", "W", "X", "Z", "`", "b", "d",
  "e", "f", "g", "h", "i", "j", "k", "l", "m", "n", "o", "p", "q",
  "\u2022", "\u201D", "\u0161", "\u203A", "\u00AE", "\u00AF", "\u00A4",
  "\u02DC", "\u2122", "\u2039", "\u0152",
  "\u00B0", "\u00B1", "\u00B2", "\u00B3", "\u00B4", "\u00B5", "\u00B6",
  "\u00FF", "\u00B7", "\u00BC", "\u00BD", "\u00BE", "\u00C0", "\u00C1",
  "\u00C6", "\u00C7", "\u00CA", "\u00CB", "\u00CE", "\u00CF", "\u00D7",
  "\u00D8", "\u00D9", "\u00DA", "\u00DB", "\u00DC", "\u00DD", "\u00E1",
  "\u00E2", "\u00E3", "\u00E4", "\u00E5", "\u00E7", "\u00E9", "\u00EA",
  "\u00EB", "\u00EC", "\u00ED", "\u00EE", "\u00F0", "\u00F1", "\u00F2",
  "\u00F3", "\u00F4", "\u00F5", "\u00F6", "\u00F7", "\u00F9", "\u00FB",
  "\u00FC", "\u00FD", "\u00FE",
]);

/**
 * Use barless SutonnyMJ pre-kar glyphs († for ে, ˆ for ৈ) at word start,
 * after punctuation/non-matra characters, and before ardha-matra/open-top consonants
 * (খ, গ, থ, ধ, প, ণ, ঙ, ঞ, গু, শু, etc.), reserving bridging ‡ / ‰ strictly for
 * medial positions where both adjacent Bengali glyphs carry top matra bars.
 */
function applyContextualBijoyPreKars(bijoy: string): string {
  let result = "";
  for (let i = 0; i < bijoy.length; i++) {
    const ch = bijoy[i];
    if (ch !== "\u2021" && ch !== "\u2020" && ch !== "\u2030" && ch !== "\u02C6") {
      result += ch;
      continue;
    }

    let prevIdx = i - 1;
    while (prevIdx >= 0 && BIJOY_ZERO_ADV_SUFFIXES.has(bijoy[prevIdx])) {
      prevIdx -= 1;
    }
    const prevBase = prevIdx >= 0 ? bijoy[prevIdx] : "";
    const nextChar = i + 1 < bijoy.length ? bijoy[i + 1] : "";

    const canBridge =
      BIJOY_WITH_RIGHT_MATRA.has(prevBase) && BIJOY_WITH_LEFT_MATRA.has(nextChar);

    if (ch === "\u2021" || ch === "\u2020") {
      result += canBridge ? "\u2021" : "\u2020"; // ‡ medially, † cleanly otherwise
    } else {
      result += canBridge ? "\u2030" : "\u02C6"; // ‰ medially, ˆ cleanly otherwise
    }
  }
  return result;
}

export function convertUnicodeToBijoy(unicodeText: string): string {
  if (!unicodeText) return "";

  const rearranged = rearrangeUnicodeToBijoy(unicodeText);
  let remaining = rearranged;
  let output = "";

  while (remaining.length > 0) {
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

  return applyContextualBijoyPreKars(output);
}

export interface BijoyRenderSegment {
  text: string;
  kind: "bijoy" | "latin";
}

function mergeAdjacentSegments(segments: BijoyRenderSegment[]): BijoyRenderSegment[] {
  const merged: BijoyRenderSegment[] = [];
  for (const seg of segments) {
    if (!seg.text) continue;
    const prev = merged[merged.length - 1];
    if (prev && prev.kind === seg.kind) {
      prev.text += seg.text;
    } else {
      merged.push({ ...seg });
    }
  }
  return merged;
}

/**
 * Convert Unicode Bengali text into mixed-font segments for Bijoy Classic (SutonnyMJ)
 * preview and .DOCX export so Bengali renders in SutonnyMJ while English words,
 * ASCII numbers, links, and file names remain crisp in standard Latin/sans font.
 */
export function segmentUnicodeForBijoyPreview(unicodeText: string): BijoyRenderSegment[] {
  if (!unicodeText) return [];

  const rawParts = unicodeText.match(
    /[\u0964\u0965\u0980-\u09FF\u200C\u200D]+|[^\u0964\u0965\u0980-\u09FF\u200C\u200D]+/g
  );
  if (!rawParts) return [];

  const initial: BijoyRenderSegment[] = rawParts.map((part) => {
    if (/[\u0964\u0965\u0980-\u09FF]/.test(part)) {
      return { text: convertUnicodeToBijoy(part), kind: "bijoy" };
    }
    return { text: part, kind: "latin" };
  });

  // Merge pure horizontal spaces sandwiched between two Bengali runs so SutonnyMJ word spacing stays natural
  for (let i = 1; i < initial.length - 1; i++) {
    if (
      initial[i].kind === "latin" &&
      /^[ \t]+$/.test(initial[i].text) &&
      initial[i - 1].kind === "bijoy" &&
      initial[i + 1].kind === "bijoy"
    ) {
      initial[i].kind = "bijoy";
    }
  }

  return mergeAdjacentSegments(initial);
}

/**
 * Segment raw Bijoy ANSI text for preview/export, keeping detected English words,
 * URLs, file names, and English-context numbers in Latin/sans font.
 */
export function segmentBijoyTextForPreview(
  bijoyText: string,
  preserveEnglish = true
): BijoyRenderSegment[] {
  if (!bijoyText) return [];
  if (!preserveEnglish) {
    return [{ text: bijoyText, kind: "bijoy" }];
  }

  const resolved = resolveBijoyTokens(bijoyText);
  const segments: BijoyRenderSegment[] = resolved.map(({ part, action }, idx) => {
    if (action === "ws") {
      const prevAction = idx > 0 ? resolved[idx - 1].action : "preserve";
      const nextAction = idx < resolved.length - 1 ? resolved[idx + 1].action : "preserve";
      return {
        text: part,
        kind: prevAction === "bijoy" && nextAction === "bijoy" ? "bijoy" : "latin",
      };
    }
    return { text: part, kind: action === "bijoy" ? "bijoy" : "latin" };
  });

  return mergeAdjacentSegments(segments);
}

// ============================================================================
// 3. BENGALI TEXT UTILITIES
// ============================================================================

export function normalizeBengaliText(text: string): string {
  return normalizeBengaliUnicode(text);
}

export function fixBengaliPunctuation(text: string): string {
  if (!text) return "";
  return text
    .replace(/([\u0980-\u09FF\s])\|/g, "$1।")
    .replace(/\|(?=\s|$)/g, "।")
    .replace(/([\u0980-\u09FF])\s+([,।?!;:])/g, "$1$2");
}

export function cleanBengaliWhitespace(text: string): string {
  if (!text) return "";
  return text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function convertEnglishToBengaliDigits(text: string): string {
  const map: Record<string, string> = {
    "0": "০", "1": "১", "2": "২", "3": "৩", "4": "৪",
    "5": "৫", "6": "৬", "7": "৭", "8": "৮", "9": "৯",
  };
  return text.replace(/[0-9]/g, (d) => map[d] ?? d);
}

export function convertBengaliToEnglishDigits(text: string): string {
  const map: Record<string, string> = {
    "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4",
    "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9",
  };
  return text.replace(/[০-৯]/g, (d) => map[d] ?? d);
}

export interface TextStats {
  chars: number;
  charsNoSpaces: number;
  words: number;
  lines: number;
  paragraphs: number;
  bengaliChars: number;
}

export function computeTextStats(text: string): TextStats {
  if (!text) {
    return { chars: 0, charsNoSpaces: 0, words: 0, lines: 0, paragraphs: 0, bengaliChars: 0 };
  }
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const lines = text.split(/\r?\n/).length;
  const paragraphs = trimmed ? trimmed.split(/\n{2,}/).filter(Boolean).length : 0;
  const bengaliChars = (text.match(/[\u0980-\u09FF]/g) ?? []).length;
  return {
    chars: text.length,
    charsNoSpaces: text.replace(/\s/g, "").length,
    words,
    lines,
    paragraphs,
    bengaliChars,
  };
}
