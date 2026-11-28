// Israel's towns by their Hebrew and English names, and a job's place as the pages show it (Sean 2026-11-26: "אשמח
// אם תוכל גם לנרמל את השמות של הערים"): boards write the same town many ways ("tel aviv", "Tel Aviv-Yafo", "תל אביב",
// "Ra'anana"), so each is shown by one name, in the language of the page. A place the list does not know keeps its
// own name, given capitals if it came in small letters or in capitals only.
import { placeShort } from "./home-jobs";

// Each Hebrew name stands for the English one the settings' areas use (settings.ts); "קריית" is written "קרית" and
// "תקוה" "תקווה" before they are looked up. Ben Gurion Airport (נתב"ג) stands for Lod, the town beside it.
export const HEBREW_PLACES: [string, string][] = [
  ["תל אביב", "tel aviv"], ["רמת גן", "ramat gan"], ["גבעתיים", "givatayim"], ["בני ברק", "bnei brak"], ["פתח תקווה", "petah tikva"],
  ["ראש העין", "rosh haayin"], ["חולון", "holon"], ["בת ים", "bat yam"], ["ראשון לציון", "rishon lezion"], ["רחובות", "rehovot"],
  ["נס ציונה", "ness ziona"], ["יהוד", "yehud"], ["איירפורט סיטי", "airport city"], ["לוד", "lod"], ["רמלה", "ramla"],
  ["קרית אונו", "kiryat ono"], ["אור יהודה", "or yehuda"], ["גבעת שמואל", "givat shmuel"], ["שוהם", "shoham"], ["יבנה", "yavne"],
  ["נתניה", "netanya"], ["חדרה", "hadera"], ["אבן יהודה", "even yehuda"], ["קדימה", "kadima"], ["תל מונד", "tel mond"],
  ["כפר סבא", "kfar saba"], ["רעננה", "raanana"], ["הרצליה", "herzliya"], ["הוד השרון", "hod hasharon"], ["רמת השרון", "ramat hasharon"],
  ["כפר יונה", "kfar yona"], ["פרדס חנה", "pardes hanna"], ["אור עקיבא", "or akiva"], ["זכרון יעקב", "zichron"], ["בנימינה", "binyamina"],
  ["חיפה", "haifa"], ["יקנעם", "yokneam"], ["קיסריה", "caesarea"], ["טירת כרמל", "tirat carmel"], ["נשר", "nesher"],
  ["מגדל העמק", "migdal haemek"], ["עפולה", "afula"], ["נצרת", "nazareth"], ["נוף הגליל", "nof hagalil"], ["כרמיאל", "karmiel"],
  ["בית שאן", "beit shean"], ["קרית ביאליק", "kiryat bialik"], ["קרית אתא", "kiryat ata"], ["קרית מוצקין", "kiryat motzkin"],
  ["קרית ים", "kiryat yam"], ["קרית חיים", "kiryat haim"], ["קרית טבעון", "kiryat tivon"], ["קרית שמונה", "kiryat shmona"],
  ["עכו", "akko"], ["נהריה", "nahariya"], ["טבריה", "tiberias"], ["צפת", "safed"],
  ["מודיעין", "modiin"], ["ירושלים", "jerusalem"], ["בית שמש", "beit shemesh"], ["מבשרת ציון", "mevaseret"], ["מעלה אדומים", "maale adumim"],
  ["אשדוד", "ashdod"], ["אשקלון", "ashkelon"], ["קרית גת", "kiryat gat"], ["קרית מלאכי", "kiryat malakhi"], ["באר שבע", "beer sheva"],
  ["ירוחם", "yeruham"], ["דימונה", "dimona"], ["ערד", "arad"], ["אילת", "eilat"], ["שדרות", "sderot"], ["נתיבות", "netivot"], ["אופקים", "ofakim"],
  ["גדרה", "gedera"], ["אריאל", "ariel"], ["נתב\"ג", "lod"], ["נתב״ג", "lod"],
  ["באר יעקב", "beer yaakov"], ["מיתר", "meitar"], ["קרית שדה התעופה", "airport city"], ["גן יבנה", "gan yavne"], ["כפר קאסם", "kafr qasim"],
];

// The other ways boards spell a town in English, by its name in the list (after the key below: small letters, no
// apostrophes, a hyphen read as a space).
const ALIASES: Record<string, string> = {
  "tel aviv yafo": "tel aviv", "tel aviv jaffa": "tel aviv", "tel aviv yaffo": "tel aviv", "telaviv": "tel aviv", "tlv": "tel aviv",
  "petach tikva": "petah tikva", "petah tiqva": "petah tikva", "petah tiqwa": "petah tikva", "petah tikvah": "petah tikva", "petach tikvah": "petah tikva",
  "herzliyya": "herzliya", "herzelia": "herzliya", "herzlia": "herzliya", "herzliya pituach": "herzliya",
  "yokneam illit": "yokneam", "yokneam ilit": "yokneam", "yoqneam": "yokneam", "yoqneam illit": "yokneam", "yoqneam ilit": "yokneam",
  "beersheba": "beer sheva", "beer sheba": "beer sheva", "beer shevaa": "beer sheva", "be er sheva": "beer sheva",
  "rishon le zion": "rishon lezion", "rishon letsiyon": "rishon lezion", "rishon leziyyon": "rishon lezion", "rishon lezion city": "rishon lezion", "rishon": "rishon lezion",
  "kfar sava": "kfar saba", "ra anana": "raanana", "zichron yaakov": "zichron", "zikhron yaakov": "zichron", "zichron yaacov": "zichron",
  "modiin maccabim reut": "modiin", "modiin illit": "modiin", "nazareth illit": "nof hagalil", "upper nazareth": "nof hagalil",
  "acre": "akko", "acco": "akko", "natanya": "netanya", "rosh ha ayin": "rosh haayin", "rosh haayn": "rosh haayin",
  "migdal ha emek": "migdal haemek", "hod ha sharon": "hod hasharon", "ramat ha sharon": "ramat hasharon", "nes ziona": "ness ziona",
  "yavneh": "yavne", "kadima zoran": "kadima", "bene beraq": "bnei brak", "bnei beraq": "bnei brak", "tirat hacarmel": "tirat carmel",
  "tirat karmel": "tirat carmel", "carmiel": "karmiel", "bet shemesh": "beit shemesh", "bet shean": "beit shean", "tzfat": "safed",
  "zefat": "safed", "qiryat gat": "kiryat gat", "qiryat ono": "kiryat ono", "kiryat-ono": "kiryat ono", "caesarea industrial park": "caesarea",
  "ben gurion airport": "lod", "givat shmuel city": "givat shmuel", "or akiva city": "or akiva", "maale adummim": "maale adumim",
  "mevaseret zion": "mevaseret", "ramat gan city": "ramat gan", "bat-yam": "bat yam", "givataim": "givatayim",
  "yehud monosson": "yehud", "yehud monoson": "yehud", "migdal haemeq": "migdal haemek", "migdal ha emeq": "migdal haemek", "herzeliya": "herzliya",
  "kefar sava": "kfar saba", "kefar saba": "kfar saba", "west jerusalem": "jerusalem", "petah": "petah tikva", "beer yaacov": "beer yaakov", "beer yakov": "beer yaakov", "kafr qasem": "kafr qasim", "kfar kasem": "kafr qasim", "kfar qasem": "kafr qasim",
};

// The English name shown, where capitals on each word are not enough.
const EN_NAMES: Record<string, string> = {
  "rosh haayin": "Rosh HaAyin", "rishon lezion": "Rishon LeZion", "hod hasharon": "Hod HaSharon", "ramat hasharon": "Ramat HaSharon",
  "migdal haemek": "Migdal HaEmek", "nof hagalil": "Nof HaGalil", "zichron": "Zichron Yaakov", "modiin": "Modi'in", "beer sheva": "Be'er Sheva",
  "maale adumim": "Ma'ale Adumim", "mevaseret": "Mevaseret Zion", "beit shean": "Beit She'an", "beer yaakov": "Be'er Ya'akov",
};

// Regions, the country, and how the work is done.
const REGIONS: [RegExp, string, string][] = [
  [/^(?:the )?(?:center|central|centre|merkaz|ה?מרכז|מרכז הארץ)$/i, "מרכז", "Center"],
  [/^(?:the )?(?:north|northern|tzafon|ה?צפון)$/i, "צפון", "North"],
  [/^(?:the )?(?:south|southern|darom|ה?דרום)$/i, "דרום", "South"],
  [/^(?:the )?(?:sharon|hasharon|ה?שרון)$/i, "השרון", "Sharon"],
  [/^(?:gush dan|גוש דן)$/i, "גוש דן", "Gush Dan"],
  [/^(?:shfela|shephelah|ה?שפלה)$/i, "השפלה", "Shfela"],
  [/^(?:multiple locations|several locations|various locations|\d+ locations|מספר מקומות|כמה מקומות)$/i, "כמה מקומות", "Several places"],
  [/^(?:nationwide|all of israel|כל הארץ|בכל הארץ|ארצי)$/i, "כל הארץ", "Nationwide"],
  [/^(?:israel|il|isr|ישראל)$/i, "ישראל", "Israel"],
  [/^(?:remote|work from home|wfh|מרחוק|עבודה מרחוק|עבודה מהבית|מהבית)$/i, "מרחוק", "Remote"],
  [/^(?:hybrid|היברידי|היברידית)$/i, "היברידי", "Hybrid"],
];

const HEBREW = /[֐-׿]/;
const key = (s: string) => s.toLowerCase().replace(/['’`"״׳]/g, "").replace(/[-‐–]/g, " ").replace(/\s+/g, " ").trim();
const heName = (he: string) => he.replace(/^קרית /, "קריית ");
const enName = (en: string) => EN_NAMES[en] ?? en.replace(/(^|\s)([a-z])/g, (_, space, c) => space + c.toUpperCase());

// One part of a place ("Tel Aviv-Yafo", "רעננה", "Center") found in the lists: its Hebrew and English names.
function find(part: string): { he: string; en: string } | null {
  // Without what is in brackets ("(hybrid)"), "אזור" before it, or "Office" after it.
  const raw = part.replace(/\s*\([^)]*\)?/g, " ").replace(/\s+/g, " ").trim().replace(/^(?:אזור|איזור|באזור|באיזור)\s+/, "")
    .replace(/\s+(?:office|offices|municipality|hq|campus|area|region)$/i, "");
  if (!raw) return null;
  const region = REGIONS.find(([re]) => re.test(raw));
  if (region) return { he: region[1], en: region[2] };
  let town: [string, string] | undefined;
  if (HEBREW.test(raw)) {
    const spelled = raw.replace(/קריית/g, "קרית").replace(/תקוה/g, "תקווה").replace(/^ת["״]א(?:\s|$)/, "תל אביב ");
    town = HEBREW_PLACES.find(([h]) => spelled === h || spelled.startsWith(`${h} `) || spelled.startsWith(`${h}-`));
  } else {
    const k = key(raw);
    const en = ALIASES[k] ?? k;
    town = HEBREW_PLACES.find(([, e]) => e === en);
  }
  return town ? { he: heName(town[0]), en: enName(town[1]) } : null;
}

// One part of a place by its one name, in the page's language. A place the lists do not know keeps its own name, given
// capitals if it was typed in small letters or in capitals only.
export function placeName(part: string, lang: string): string {
  const raw = part.replace(/\s+/g, " ").trim();
  if (!raw) return "";
  const hit = find(raw);
  if (hit) return lang === "he" ? hit.he : hit.en;
  if (!HEBREW.test(raw) && (raw === raw.toLowerCase() || raw === raw.toUpperCase())) return raw.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, mark, c) => mark + c.toUpperCase());
  return raw;
}

const COUNTRY = new Set(["ישראל", "Israel"]);
// Words that say nothing about where: left out.
const NOWHERE = /^(?:hq|headquarters|unknown|not stated|n\/a|na|none|tbd|לא צוין)$/i;

// A part's pieces between a slash or a spaced dash ("Israel - Tel Aviv", "Tel Aviv/ Netanya", "Tel Aviv- Toha"): the
// ones the list knows, when any is known; else the part as it is. A dash inside a name ("Tel Aviv-Yafo") stays.
function pieces(part: string, lang: string) {
  const bits = part.split(/\s*\/\s*|\s+[-–]\s*|\s*[-–]\s+|\s*:\s*|\s+and\s+|\s+ו\s+/i).map((b) => b.trim()).filter(Boolean);
  if (bits.length < 2) return [placeName(part, lang)];
  const kept = bits.filter((b) => find(b));
  return kept.length ? kept.map((b) => placeName(b, lang)) : [placeName(part, lang)];
}

// A job's place as a list shows it: short (placeShort), each part by its one name, a name said twice said once, and
// the country left out when a town or a region is named beside it ("Rehovot,ISR" is "רחובות").
export function placeShown(location: unknown, lang: string): string {
  // Brackets go first, so "Tel Aviv District, Israel (hybrid)" is still "Tel Aviv".
  const short = placeShort(String(location ?? "").replace(/\s*\([^)]*\)/g, ""));
  const names = [...new Set(short.split(/\s*[,;]\s*/).filter((p) => !NOWHERE.test(p.trim())).flatMap((p) => pieces(p, lang)).filter(Boolean))];
  const local = names.filter((n) => !COUNTRY.has(n));
  return (local.length ? local : names).join(", ");
}
