/**
 * Canonical Bengali Unicode <-> Classic Bijoy (SutonnyMJ ANSI) Converter Engine
 *
 * Follows the standard open-source Avro / Bijoy Classic (SutonnyMJ) glyph mapping:
 * - Accurate SutonnyMJ ligatures: ল্ড (ì), ন্ন (bœ), রু (i“), রূ (iƒ), শু (ï), গু (¸), হু (û),
 *   ন্ড (Û), ন্ট (›U), ন্ত (š—), ন্ত্র (š¿), ন্ধ (Ü), ক্ষ (¶), জ্ঞ (Á), স্ক্র (¯Œ), গ্র (M«),
 *   চ্ছ (”Q), ক্স (·), ণ্ড (Ê), ঙ্ক (¼), etc.
 * - Full pre-kar (ি, ে, ৈ), compound kar (ো = ে+া, ৌ = ে+ৗ), reph (র্ <-> ©),
 *   r-phala (্র <-> «/Ö/ª), j-phala (্য <-> ¨), and র‍্য (i¨) reordering.
 * - Preserves English words/letters (A-Z, a-z, e.g. slow pan, blur, zoom-in, 1080p) untouched.
 * - Protects bullets (•, ◦, ▪) and dashes (—, –, -) from SutonnyMJ ANSI glyph collisions (ঙ, ড়, ু).
 */

const BIJOY_MARKER_REGEX =
  /[†‡Š‹ŒŽÔÕÖ×ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿ©ª¨¶ÁËšÍ¯³µÎÏ”›º½¾¼¹¸·ÀÂÃÄÅÆÇÈÉÊ¤¥¦§£¢¡°±²´•˜™œŸ­®]/;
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
    .replace(/[\u200B\u200E\u200F\uFEFF\u00AD\uFFFD]/g, "")
    .replace(/([^\u09B0])[\u200C\u200D]/g, "$1")
    .replace(/\u09B0[\u200C\u200D]([^\u09CD])/g, "র$1");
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
  ["\u00E5\u201C", "ভ্রু"], // å“
  ["\u00E5\u00E6", "ভ্রু"], // åæ
  ["\u00A4\u00F8", "ম্ল"], // ¤ø
  ["\u00A4\u00AD", "ম্ল"], // ¤­
  ["\u00AF\u00F8", "স্ল"], // ¯ø
  ["\u00AF\u00AD", "স্ল"], // ¯­
  ["M\u00AAy", "গ্রু"], // Mªy
  ["i\u00A8", "র\u200D্য"], // i¨ -> র‍্য
  ["\u00AA\u00A8", "্র্য"], // ª¨
  ["\u00AB\u00A8", "্র্য"], // «¨
  ["\u00D6\u00A8", "্র্য"], // Ö¨
  ["i\u201C", "রু"], // i“ -> রু
  ["i\u00E6", "রু"], // iæ -> রু
  ["i\u0192", "রূ"], // iƒ -> রূ
  ["K\u00A1", "ক্ব"], // K¡
  ["K\u00AC", "ক্ল"], // K¬
  ["\u00AF\u0152", "স্ক্র"], // ¯Œ
  ["\u00AF\u2039\u00D6", "স্ক্র"], // ¯‹Ö
  ["\u00AF\u2039\u00AB", "স্ক্র"], // ¯‹«
  ["\u00AE\u0152", "ষ্ক্র"], // ®Œ
  ["M\u0153", "গ্ন"], // Mœ
  ["M\u00A5", "গ্ম"], // M¥
  ["M\u00AD", "গ্ল"], // M­
  ["M\u00F8", "গ্ল"], // Mø
  ["\u2022\u00B6", "ঙ্ক্ষ"], // •¶
  ["\u2022L", "ঙ্খ"], // •L
  ["\u2022N", "ঙ্ঘ"], // •N
  ["\u201DP", "চ্চ"], // ”P
  ["\u201DQ", "চ্ছ"], // ”Q
  ["\u201DT", "চ্ঞ"], // ”T
  ["R\u00A1", "জ্ব"], // R¡
  ["U\u00A1", "ট্ব"], // U¡
  ["U\u00A5", "ট্ম"], // U¥
  ["\u0161\u2018", "ন্তু"], // š‘
  ["Y^", "ণ্ব"],
  ["Z\u0153", "ত্ন"], // Zœ
  ["Z\u00A5", "ত্ম"], // Z¥
  ["Z\u00A1", "ত্ব"], // Z¡
  ["_¡", "থ্ব"],
  ["\u02DCM", "দ্গ"], // ˜M
  ["\u02DCN", "দ্ঘ"], // ˜N
  ["\u02DC\u00A1", "দ্ব"], // ˜¡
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
  ["\u0161\u2019", "ন্থ"], // š’
  ["\u203A`", "ন্দ"], // ›`
  ["\u203Aa", "ন্ধ"], // ›a
  ["\u203A\u00D8", "ন্দ্ব"], // ›Ø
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
  ["k\u00AA", "শ্র"], // kª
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
  ["\u00A9", "র্"], // ©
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
  ["\u00D0", "-"], // Ð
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

function rearrangeBijoyToUnicode(str: string): string {
  // First pass: trailing reph (© -> র্) moves BEFORE the preceding cluster
  let i = 0;
  while (i < str.length) {
    if (
      i < str.length - 1 &&
      str[i] === "র" &&
      isBanglaHalant(str[i + 1]) &&
      !isBanglaHalant(str[i - 1] ?? "") &&
      !(
        i + 3 < str.length &&
        isBanglaBanjonborno(str[i + 2]) &&
        isBanglaHalant(str[i + 3])
      )
    ) {
      let j = 1;
      while (true) {
        if (i - j - 1 < 0) break;
        if (
          isBanglaBanjonborno(str[i - j - 1]) &&
          isBanglaHalant(str[i - j])
        ) {
          j += 2;
        } else {
          break;
        }
      }
      // If a pre-kar sits right before the cluster, step back one more so reph lands inside/before properly
      if (i - j - 1 >= 0 && isBanglaKar(str[i - j])) {
        // Wait until second pass handles kar + reph interaction cleanly
      }
      str =
        str.slice(0, i - j) +
        str[i] +
        str[i + 1] +
        str.slice(i - j, i) +
        str.slice(i + 2);
      i += 2;
      continue;
    }
    i += 1;
  }

  str = str.replace(/্্/g, "্");

  // Second pass: reph with conjuncts, vowel/halant swaps, pre-kar -> post-kar, nukta
  i = 0;
  while (i < str.length) {
    if (
      i < str.length - 1 &&
      str[i] === "র" &&
      isBanglaHalant(str[i + 1]) &&
      !isBanglaHalant(str[i - 1] ?? "") &&
      isBanglaHalant(str[i + 2] ?? "")
    ) {
      let j = 1;
      while (true) {
        if (i - j < 0) break;
        if (
          isBanglaBanjonborno(str[i - j]) &&
          isBanglaHalant(str[i - j - 1] ?? "")
        ) {
          j += 2;
        } else if (j === 1 && isBanglaKar(str[i - j])) {
          j += 1;
        } else {
          break;
        }
      }
      str =
        str.slice(0, i - j) +
        str[i] +
        str[i + 1] +
        str.slice(i - j, i) +
        str.slice(i + 2);
      i += 1;
      continue;
    }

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

    // র + halant + kar -> kar + র + halant
    if (
      i > 0 &&
      i < str.length - 1 &&
      str[i] === "্" &&
      str[i - 1] === "র" &&
      str[i - 2] !== "্" &&
      isBanglaKar(str[i + 1])
    ) {
      str =
        str.slice(0, i - 1) +
        str[i + 1] +
        str[i - 1] +
        str[i] +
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
  "me", "gb", "eb", "ab", "cb", "kb", "mb", "bq", "fq", "gq", "hq", "jq", "kq", "mq", "nq",
  "feb", "kni", "mgq", "djb", "bvg", "fvj", "evsjv", "gvbyl", "wK", "wZb", "mr",
  "ej", "nj", "Kj", "Pj", "Ki", "Mi", "Pi", "Ri", "Zi", "Wi", "Gi", "Ai", "Bi", "Di",
  "Kjg", "Kgj", "Mgb", "Pjb", "Kib", "Rjb",
  // Common uppercase-initial / short Bijoy words
  "A", "B", "D", "G", "I",
  "Av", "GK", "GB", "IB", "KB", "WU", "KU", "PU", "MU", "RU",
  "Ges", "Ggb", "GLb", "GKU", "Ask", "esk", "grm", "Drm",
]);

const KNOWN_2_LETTER_ACRONYMS = new Set([
  "AI", "UI", "UX", "HD", "OK", "TV", "PC", "OS", "IP", "ID", "HR", "PR", "IT", "CS",
  "DB", "QA", "CV", "PM", "AM", "US", "UK", "UN", "EU", "BD", "KB", "MB", "GB", "TB",
  "PX", "EM", "VR", "AR", "ML", "DL", "JS", "TS", "CI", "CD", "VS", "FX", "FM", "AC",
  "DC", "UV", "IR", "IQ", "EQ", "DJ", "HP", "LG", "AD", "BC",
]);

function hasImpossibleBijoyEnglishPattern(core: string): boolean {
  const lower = core.toLowerCase();
  if (/w$/.test(lower)) return true; // Bijoy 'w' (ি) never ends a word
  if (/^y/.test(lower)) return true; // Bijoy 'y' (ু) never starts a word
  if (/[rt][aeiouy]/.test(lower)) return true; // ৎ/ঃ never precede vowels
  if (/^[^vwxyA]*u/.test(core)) return true; // ঁ without preceding vowel/kar
  if (
    /(oo|ee|ea|ou|au|ai|ie|ei|ui|io|ia|oa|ck|qu|wh|ing|tion|sion|ment|ness|able|ible|ous|ful|less)/.test(
      lower
    )
  ) {
    return true;
  }
  if (/[aeiou]x($|[tpca])/.test(lower)) return true;
  if (/^w[oaeurh]/.test(lower)) return true;
  return false;
}

function isLikelyEnglishToken(token: string): boolean {
  // Standalone symbols, bullets, dashes stay untouched when preserveEnglish is on
  if (/^[\u2013\u2014\u2022\u25E6\u25AA\u25CF\u2023·-]+$/.test(token)) {
    return true;
  }

  // Never skip tokens that contain any high-ANSI Bijoy marker or Bijoy symbols (&, _, `, ~, |)
  if (BIJOY_MARKER_REGEX.test(token) || /[&_`~|]/.test(token)) {
    return false;
  }

  const core = token.replace(/^[("'[{<.,;:!?]+|[)"'\]}>.,;:!?]+$/g, "");
  if (!core) return false;

  if (/^(https?:\/\/|www\.)/i.test(core) || core.includes("@") || core.includes("/")) {
    return true;
  }

  if (!/^[A-Za-z0-9-]+$/.test(core)) {
    return false;
  }

  // Pure numbers (2026) convert to Bengali digits (২০২৬)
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

  if (KNOWN_BIJOY_WORDS.has(core)) {
    return false;
  }

  if (/^[A-Z]{2}$/.test(core)) {
    return KNOWN_2_LETTER_ACRONYMS.has(core);
  }

  if (/^[A-Z]{3,}$/.test(core)) {
    return true;
  }

  if (/^[o-vx-zO-VX-Z][A-Za-z]+$/.test(core)) {
    return true;
  }

  if (core.length >= 2 && hasImpossibleBijoyEnglishPattern(core)) {
    return true;
  }

  if (/^[A-Z][a-z]{2,}$/.test(core) && /[aeiouy]/.test(core.slice(1)) && !/[vwxy]/.test(core)) {
    return true;
  }

  if (/^[a-z]{3,}$/.test(core) && !/[vwxyz]/.test(core)) {
    return true;
  }

  return false;
}

function convertBijoySegment(segment: string): string {
  if (!segment || segment === "·") return segment;
  let text = segment;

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

  return rearrangeBijoyToUnicode(converted);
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

  const parts = cleanedInput.split(/(\s+)/);
  return parts
    .map((part) => {
      if (!part || /^\s+$/.test(part)) return part;
      if (isLikelyEnglishToken(part)) return part;
      return convertBijoySegment(part);
    })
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
  ["্র্য", "ª¨"],
  ["চ্ছ্ব", "”Q¡"],
  ["ক্ষ্ম", "¶¥"],
  ["ষ্ক্র", "®Œ"],
  ["স্ক্র", "¯Œ"],
  ["ম্ভ্র", "¤£"],
  ["ন্ত্ব", "š—¡"],
  ["স্ত্ব", "¯—¡"],
  ["জ্জ্ব", "¾¡"],
  ["গ্রু", "Mªy"],
  ["দ্রু", "`ª“"],
  ["ভ্রু", "å“"],
  ["ঙ্ক", "¼"],
  ["ঙ্ক্ষ", "•¶"],
  ["ঙ্খ", "•L"],
  ["ঙ্গ", "½"],
  ["ঙ্ঘ", "•N"],
  ["চ্চ", "”P"],
  ["চ্ছ", "”Q"],
  ["চ্ঞ", "”T"],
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
  ["ণ্ড", "Ê"],
  ["ণ্ব", "Y^"],
  ["ত্ত", "Ë"],
  ["ত্ত্ব", "Ë¡"],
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
  ["দ্ভ", "™¢"],
  ["দ্ম", "Ù"],
  ["ধ্ব", "aŸ"],
  ["ধ্ম", "a¥"],
  ["ন্ট", "›U"],
  ["ন্ঠ", "Ú"],
  ["ন্ড", "Û"],
  ["ন্ত্র", "š¿"],
  ["ন্তু", "š‘"],
  ["ন্ত", "š—"],
  ["ন্থ", "š’"],
  ["ন্দ্ব", "›Ø"],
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
  ["প্ল", "c­"],
  ["প্স", "á"],
  ["ফ্ল", "d¬"],
  ["ব্জ", "â"],
  ["ব্দ", "ã"],
  ["ব্ধ", "ä"],
  ["ব্ব", "eŸ"],
  ["ব্ল", "e­"],
  ["ভ্র", "å"],
  ["ম্ন", "gœ"],
  ["ম্প", "¤ú"],
  ["ম্ফ", "ç"],
  ["ম্ব", "¤^"],
  ["ম্ভ", "¤¢"],
  ["ম্ম", "¤§"],
  ["ম্ল", "¤­"],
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
  ["স্ত", "¯—"],
  ["স্থ", "¯’"],
  ["স্ন", "mœ"],
  ["স্প", "¯ú"],
  ["স্ফ", "ù"],
  ["স্ব", "¯^"],
  ["স্ম", "¯§"],
  ["স্ল", "¯­"],
  ["হ্ণ", "nè"],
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
  ["ক্ষ", "¶"],
  ["ক্স", "·"],
  ["গ্ধ", "»"],
  ["গ্ন", "Mœ"],
  ["গ্ম", "M¥"],
  ["গ্ল", "M­"],

  // Consonant + u/U special SutonnyMJ ligatures (must precede base consonant + ু)
  ["গু", "¸"],
  ["রু", "i“"],
  ["রূ", "iƒ"],
  ["শু", "ï"],
  ["হু", "û"],

  // Reph & Fala forms
  ["র্", "©"],
  ["্র", "«"],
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

  let barrier = 0;
  for (let i = 0; i < str.length; i++) {
    // Move pre-kar (ি, ে, ৈ) before its consonant cluster
    if (isBanglaPreKar(str[i])) {
      let j = 1;
      while (i - j >= 0 && isJoinableConsonant(str[i - j])) {
        if (i - j <= barrier) break;
        if (i - j - 1 >= 0 && isBanglaHalant(str[i - j - 1])) {
          // Keep j-fala/r-fala/conjunct together; allow ZWJ in র‍্য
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
      // Also handle র‍্য where র + ZWJ + ্ + য precedes pre-kar
      if (
        i - j - 2 >= 0 &&
        isBanglaHalant(str[i - j - 1]) &&
        (str[i - j - 2] === "\u200D" || str[i - j - 2] === "\u200C") &&
        i - j - 3 >= 0 &&
        str[i - j - 3] === "র"
      ) {
        j += 3;
      }

      const temp =
        str.slice(0, i - j) +
        str[i] +
        str.slice(i - j, i) +
        str.slice(i + 1);
      str = temp;
      barrier = i + 1;
      continue;
    }

    // Move Reph (র + ্, NOT preceded by ্ or ZWJ/ZWNJ) to after target cluster + any pre-kar
    if (
      i > 0 &&
      i < str.length - 1 &&
      isBanglaHalant(str[i]) &&
      str[i - 1] === "র" &&
      !isBanglaHalant(str[i - 2] ?? "") &&
      str[i - 2] !== "\u200D" &&
      str[i - 2] !== "\u200C"
    ) {
      let j = 1;
      let foundPreKar = 0;
      while (i + j < str.length) {
        if (
          isJoinableConsonant(str[i + j]) &&
          isBanglaHalant(str[i + j + 1] ?? "")
        ) {
          j += 2;
        } else if (
          isJoinableConsonant(str[i + j]) &&
          isBanglaPreKar(str[i + j + 1] ?? "")
        ) {
          foundPreKar = 1;
          break;
        } else {
          break;
        }
      }
      const temp =
        str.slice(0, i - 1) +
        str.slice(i + j + 1, i + j + foundPreKar + 1) +
        str.slice(i + 1, i + j + 1) +
        str[i - 1] +
        str[i] +
        str.slice(i + j + foundPreKar + 1);
      str = temp;
      i += j + foundPreKar;
      barrier = i + 1;
      continue;
    }
  }

  return str;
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

  return output;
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
