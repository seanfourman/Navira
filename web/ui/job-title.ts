// A job's title as the app shows it (Sean 2026-11-26: "יש לך דרך לנרמל את השמות של המשרות? כי לפעמים זה נראה מחריד").
// Boards hand over titles as their posters typed them: a reference number, the town, the stack, a requirement and a
// pitch after the role, the case typed by hand ("software engineer", "FULL STACK DEVELOPER"), entities and emoji. Only
// the shown text changes; the title saved, searched and sent on to /apply stays the board's own.
//   tidyTitle: what a title says, cleaned: no reference numbers, entities or emoji, the spacing and the case put right.
//   shortTitle: the role alone, for a list: also without the town, the employer, a requirement or a pitch, and the
//   parts after the role dropped from the end while it is too long. A part that says what kind of position it is (a
//   student or a replacement post, a graduates' route, a level) stays.

const HEBREW = /[֐-׿]/;

// Entities a board leaves undecoded.
const ENTITIES: Record<string, string> = { amp: "&", quot: '"', apos: "'", rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', ndash: "-", mdash: "-", nbsp: " ", lt: "<", gt: ">", hellip: "..." };
const decode = (s: string) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);

// A reference number: digits, at least three, with a few letters before or after ("SK 26744", "LG8961", "27588HB",
// "JB-2605"), but not a year ("2027", a graduates' intake).
const CODE = String.raw`(?:#|[A-Z]{1,4}[-\s]?)?\d{4,}(?:\s?[A-Z]{1,3})?`;
const isYear = (s: string) => /^20[2-3]\d$/.test(s.trim());
const dropCodes = (s: string) => s
  // In brackets anywhere: "(SK 26744)", "[27641 SK ]", "(1007095)".
  .replace(new RegExp(String.raw`[(\[]\s*(${CODE})\s*[)\]]`, "g"), (m, code) => (isYear(code) ? m : " "))
  // At the start: "22026 - Junior Tester".
  .replace(new RegExp(String.raw`^\s*(${CODE})\s*[-–—:|]\s*`), (m, code) => (isYear(code) ? m : ""))
  // At the end after a mark: "Junior QA Tester - 244149", ", JB-2605", "| 5373".
  .replace(new RegExp(String.raw`\s*[-–—:|,]\s*(${CODE})\s*$`), (m, code) => (isYear(code) ? m : ""))
  // A number marked as one anywhere: "#6867".
  .replace(/\s*#\d{3,}\b/g, "");

// Words written one way whatever case the poster typed them in.
const KNOWN: Record<string, string> = Object.fromEntries([
  "AI", "ML", "QA", "QC", "BI", "IT", "UI", "UX", "API", "APIs", "SQL", "AWS", "GCP", "SAP", "HANA", "ERP", "CRM", "PHP", "FPGA", "VLSI", "ASIC",
  "RTL", "RT", "RF", "SRE", "BSP", "DSP", "NLP", "LLM", "LLMs", "RAG", "GenAI", "SaaS", "HR", "R&D", "ETL", "DBA", "PLC", "CNC", "HVAC", "GIS",
  "ABAP", "DevOps", "MLOps", "DevSecOps", "FinOps", "Fullstack", "JavaScript", "TypeScript", "Node.js", "NodeJS", "React", "Angular",
  "Python", "Java", "MongoDB", "PostgreSQL", "MySQL", "GraphQL", "Kubernetes", "Docker", "Linux", "Salesforce", "Oracle", "Snowflake", "dbt",
  "iOS", "macOS", "Android", ".NET", "C#", "C++", "Golang", "Scala", "Kotlin", "Vue.js", "Next.js", "PySpark", "Kafka", "Azure", "NOC", "PCB",
  "IoT", "VR", "XR", "3D", "2D", "B2B", "B2C", "II", "III", "IV", "Jr", "Sr", "PMO", "CTO", "Web", "SOC",
].map((w) => [w.toLowerCase(), w]));
KNOWN.lll = "III";

// Spellings fixed: a few a poster's typing leaves in a title.
const TYPOS: Record<string, string> = {
  enginer: "engineer", engeneer: "engineer", enginner: "engineer", engineeer: "engineer", devloper: "developer", develpoer: "developer",
  developper: "developer", angulae: "angular", jounior: "junior", junoir: "junior", juinor: "junior",
};

// Small words stay small inside an English title.
const SMALL = new Set(["a", "an", "and", "or", "of", "the", "for", "to", "in", "at", "on", "with", "by", "via", "vs", "per", "from"]);

// The words of a title typed in capitals that are words, not abbreviations: given small letters after the first even
// when the rest of the title is not in capitals ("Data Science INTERN", "Integration TEST Engineer"). Other words in
// capitals ("SIEM", "XSOAR", "DOCA") are someone's names and stay, unless the whole title is in capitals.
const WORDS = new Set(("engineer engineers engineering developer developers development software hardware system systems test tester testing data "
  + "junior senior intern interns internship student students manager analyst full stack fullstack backend frontend front back end web mobile "
  + "automation support technical technician team lead leader product project quality assurance control specialist architect scientist science "
  + "research researcher operator sales service customer entry level graduate graduates embedded cloud cyber security network integration commerce "
  + "platform application applications infrastructure algorithm algorithms vision computer machine learning deep programmer consultant coordinator "
  + "administrator design designer verification validation position remote hybrid transformation manual expert office operations").split(" "));

// A Latin word's case: words with a capital inside them ("SONiC", "eBay", "In-App") as typed; a known word its own
// way; a word in capitals as above; a word in small letters, or a capital and then small ones, given a capital first,
// except a small word inside a title.
function word(w: string, first: boolean, shouting: boolean) {
  const lower = w.toLowerCase();
  const fixed = TYPOS[lower];
  const base = fixed ?? lower;
  const caps = w === w.toUpperCase() && /[A-Z]/.test(w);
  const small = w === lower;
  const capital = /^[A-Z][a-z]/.test(w) && w.slice(1) === w.slice(1).toLowerCase();
  if (!(small || caps || capital || fixed)) return w;
  // "it" is a word too ("We really appreciate it"): IT only in capitals.
  if (KNOWN[base] && (base !== "it" || caps)) return KNOWN[base];
  if (caps && !fixed) {
    const isWord = base.split("-").every((p) => WORDS.has(p));
    if (!isWord && !(shouting && w.replace(/[^A-Z]/g, "").length >= 4)) return w;
  }
  if (!first && SMALL.has(base)) return base;
  return base.replace(/(^|-)([a-z])/g, (_, dash, c) => dash + c.toUpperCase());
}

// The whole title in capitals: most of its Latin words, one of them a long one that is not a known abbreviation.
function isShouting(s: string) {
  const words = s.match(/[A-Za-z][A-Za-z'-]+/g) ?? [];
  const caps = words.filter((w) => w === w.toUpperCase());
  return words.length > 0 && caps.length / words.length >= 0.6 && caps.some((w) => w.length >= 4 && !KNOWN[w.toLowerCase()]);
}

function recase(s: string) {
  const shouting = isShouting(s);
  return s.replace(/[.A-Za-z][A-Za-z0-9.+#&'-]*/g, (w, at: number) => {
    const just = s[at - 1] ?? "";
    // Part of a code or a product's name: after a digit or a slash with no space ("S/4HANA").
    if (/[0-9]/.test(just)) return w;
    if (/^\./.test(w) || /^[a-z]+\.[a-z]+$/i.test(w)) return KNOWN[w.toLowerCase()] ?? w;
    const clean = w.replace(/-+$/, "");
    const before = s.slice(0, at).trimEnd();
    // A Latin run starts at the title's start, after a mark, or after a word that is not Latin ("data Engineer" after Hebrew).
    const first = !before || !/[A-Za-z0-9.+#)'",&]$/.test(before) || /[|:(\-/]$/.test(before);
    return word(clean, first, shouting) + w.slice(clean.length);
  });
}

// Spacing: the gender forms of a Hebrew word joined ("מפתח /ת" is "מפתח/ת", "בודק\ת" is "בודק/ת"), a Hebrew letter
// before a hyphen kept on its word ("ו- AI" is "ו-AI"), a slash between Latin words spaced on one side closed up ("PL
// /SQL"), nothing just inside brackets, nothing before a comma, one space between words, a dash spaced on one side only
// spaced on both ("QA) -ירושלים") but closed up inside brackets ("(Junior- Mid-Level)"), the long dashes plain, a Latin
// word and a Hebrew one typed together set apart ("DevOpsמנוסה"), and "m/f/d" left out.
function spacing(s: string) {
  return s
    .replace(/\(?\b[mfwdx]\s*\/\s*[mfwdx](?:\s*\/\s*[mfwdx])?\b\)?/gi, " ")
    .replace(/^\d{1,2}[.)]\s+(?=\D)/, "")
    .replace(/([A-Za-z])\s*\\\s*(?=[A-Za-z])/g, "$1 / ")
    .replace(/([֐-׿.])\s*[\\/]\s*([֐-׿]{1,3})(?=[\s,.)|\-–—!?:]|$)/g, "$1/$2")
    .replace(/([֐-׿"'])\s+\/(?=[֐-׿])/g, "$1/").replace(/([֐-׿"'])\/\s+(?=[֐-׿])/g, "$1/")
    .replace(/([A-Za-z])(?=[א-ת])/g, "$1 ")
    .replace(/([A-Za-z0-9+#.])\s+\/(?=[A-Za-z0-9.])/g, "$1/").replace(/([A-Za-z0-9+#.])\/\s+(?=[A-Za-z0-9.])/g, "$1/")
    .replace(/\s*[–—]\s*/g, " - ")
    .replace(/(^|[\s(])([ובלהמשכ])\s*-\s*(?=[^\s-])/g, "$1$2⁠")
    .replace(/\(\s*\(\s*([^()]*?)\s*\)\s*\)/g, "($1)")
    .replace(/\(\s+/g, "(").replace(/\s+\)/g, ")").replace(/\(\s*\)/g, " ")
    .replace(/\(([^()]*)\)/g, (_, inside) => `(${inside.replace(/([A-Za-z])-\s+(?=[A-Za-z])/g, "$1-").replace(/([A-Za-z])\s+-(?=[A-Za-z])/g, "$1-")})`)
    .replace(/(\S)\s+-(?=[^\s\d-])/g, "$1 - ").replace(/([^\s\d-])-\s+(?=\S)/g, "$1 - ")
    .replace(/⁠/g, "-")
    .replace(/\s*\|\s*/g, " | ")
    .replace(/\s+([,:;!?])/g, "$1").replace(/\s+\.(?=\s|$)/g, ".").replace(/,(?=[^\s\d])/g, ", ")
    .replace(/\s+/g, " ")
    .replace(/^[\s!.:,;|\-*•·]+/, "").replace(/[\s!.:,;|\-*•·]+$/, "")
    .trim();
}

export function tidyTitle(title: unknown): string {
  const raw = String(title ?? "");
  let s = decode(raw).replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]/gu, " ").replace(/\s+/g, " ");
  s = dropCodes(s);
  s = spacing(s);
  s = recase(s);
  return s || raw.trim();
}

// Places: a town, a district, the country or how the work is done, in English or Hebrew.
const PLACE = [
  "israel", "tel[\\s-]?aviv(?:[\\s-]yafo)?", "herzl?iy?a", "haifa", "jerusalem", "petah[\\s-]?tikva", "petach[\\s-]?tikva", "ra'?anana", "netanya",
  "be'?er[\\s-]?sheva", "yokneam(?:[\\s-]illit)?", "yoqneam", "kfar[\\s-]?saba", "rosh[\\s-]?ha'?ayin", "ramat[\\s-]?gan", "hod[\\s-]?hasharon",
  "rehovot", "caesarea", "airport city", "or[\\s-]?yehuda", "bnei[\\s-]?brak", "holon", "givatayim", "modi'?in", "ashdod", "ashkelon", "lod",
  "ness[\\s-]?ziona", "rishon(?:[\\s-]?le[\\s-]?zion)?", "kiryat[\\s-]\\w+", "nazareth", "karmiel", "migdal[\\s-]?ha'?emek", "hadera", "yavne",
  "beit[\\s-]?shemesh", "eilat", "nahariya", "akko", "acre", "afula", "tiberias", "sderot", "dimona", "zichron(?:[\\s-]ya'?akov)?",
  "(?:the\\s)?(?:center|central|north|northern|south|southern)(?:\\s(?:district|israel|area|region))?", "remote", "hybrid",
  "ישראל", "תל[\\s-]?אביב(?:[\\s-]יפו)?", "הרצליה", "חיפה", "ירושלים", "פתח[\\s-]?תקו?וה", "פ\"ת", "רעננה", "נתניה", "באר[\\s-]?שבע", "יקנעם(?: עילית)?",
  "כפר[\\s-]?סבא", "ראש[\\s-]?העין", "רמת[\\s-]?גן", "הוד[\\s-]?השרון", "רמת[\\s-]?השרון", "רחובות", "קיסריה", "אור[\\s-]?יהודה", "בני[\\s-]?ברק",
  "חולון", "גבעתיים", "מודיעין", "אשדוד", "אשקלון", "נס[\\s-]?ציונה", "ראשון[\\s-]?לציון", "ראשל\"צ", "מגדל[\\s-]?העמק", "חדרה", "יבנה", "לוד", "רמלה",
  "בית[\\s-]?שמש", "אילת", "נהריה", "עכו", "עפולה", "טבריה", "קריית[\\s-]\\S+", "קרית[\\s-]\\S+", "יהוד", "שוהם", "קדימה", "אבן יהודה", "כרמיאל",
  "נצרת", "זכרון יעקב", "בנימינה", "נשר", "טירת כרמל", "פארק\\s\\S+", "ה?מרכז(?: הארץ)?", "ה?צפון", "ה?דרום", "ה?שרון", "ה?שפלה", "גוש דן",
  "עבודה מהבית", "היברידי(?:ת)?", "area", "region",
].join("|");
const JOIN = "(?:\\s*[,/&]\\s*|\\s+and\\s+|\\s+ו|\\s+)";
const PLACE_ONLY = new RegExp(`^(?:in |based in |at |ב|ל|באזור |אזור |באיזור |איזור |שלוחת |שלוחה ב|סניף )?(?:${PLACE})(?:${JOIN}(?:${PLACE}))*$`, "i");
const onlyPlace = (part: string) => PLACE_ONLY.test(part.trim()) || /^(?:אזור|באזור|איזור|באיזור) (?:ה?תעשי[יה]+)/.test(part.trim());

// A requirement or a pitch, not part of the role: experience asked for, a clearance, money, how the work is done, an
// exclamation.
const ASK = /\b(required|requirements?|experience[ds]?|years?|must|clearance|salary|bonus|immediate|urgent|hiring|apply|gpa|universities|leading|company|startup)\b|\d+\+|שנות ניסיון|שנים|ניסיון|נסיון|סיווג|שכר|תנאים|מעולים|מדהימ|הזדמנות|מוביל|מובילה|מצוינ|מצויינ|לא קורס|היברידי|מהבית|במתכונת|!|\?/i;
// A part that says what kind of position it is, kept: a student or a replacement post, a graduates' or entry route,
// a level.
const KIND = /\b(students?|interns?|internship|co-?op|maternity|temporary|replacement|graduates?|grads?|entry[- ]level|junior|jr|senior|sr|mid[- ]?level|part[- ]time|career path)\b|סטודנט|מתמחה|התמחות|החלפה|חל["״]ד|זמני|בוגר|ג'וניור|ג׳וניור|מתחיל|משרה חלקית/i;

// Openings that are not the role: "We are hiring:", "דרוש/ה", "לחברה ביטחונית מובילה בשפלה דרוש/ה", "לחברה ביטחונית
// בירושלים,", "ONE מגייסת", "BDO מגייסים |", "מגייסים", "משרת".
const HIRING = /^(?:we(?:'re|\s+are)\s+hiring|now\s+hiring|hiring|join\s+(?:us|our\s+team)|open\s+position|job\s+opening)\b\s*[:!|-]*\s*/i;
const FOR_FIRM = /^ל(?:חברה|חברת|ארגון|בנק|משרד|גוף|מוסד|מכללה|רשות|קבוצת)[^,]{0,60},\s*/;
const WANTED = /^(?:.{0,80}?\s)?(?:דרוש|דרושה|דרושים|דרושות|דרושים\.ות|דרוש\/ה|דרוש\.ה|דרושים\/ות|דרוש\/דרושה)(?:!+)?\s+/;
const HIRES = /^(?:[^\s|]+(?:\s[^\s|]+){0,3}\s)?(?:מגייס|מגייסת|מגייסים|מגייסות)\s*[|:-]?\s+/;
// Endings about the employer, not the role: "לחברה ביטחונית", "לארגון ממשלתי בירושלים", "בסטארטאפ DefenseTech",
// "עבור חברת Start up", "at a cybersecurity startup".
const FOR_WHOM = /\s(?:ל|ב|עבור\s)(?:חברה|חברת|חברות|ארגון|גוף|משרד|מוסד|סטארטאפ|סטרטאפ|סטארט-אפ|קבוצת|רשות|מכללה|מכון|בית חולים|ביה"ח|בנק)(?=[\s,]|$).*$|\sעבור\s.*$|\s(?:at|for|with)\s(?:a|an|our|one of|leading)\s.*$|\sbased in\s.*$/i;
// An ending "with" or "עם" a requirement: "עם סיווג ביטחוני רמה 1", "with 3+ years".
const WITH_ASK = /\s(?:עם|with)\s(.*)$/i;

const LONG = 60;

// A title cut at " - " and " | ", but not inside brackets ("Engineer (Endpoint Privilege Manager - Idira)").
function splitTop(s: string) {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "(" || c === "[") depth++;
    else if ((c === ")" || c === "]") && depth > 0) depth--;
    else if (depth === 0 && (s.startsWith(" - ", i) || s.startsWith(" | ", i))) { out.push(s.slice(start, i)); start = i + 3; i += 2; }
  }
  out.push(s.slice(start));
  return out;
}

export function shortTitle(title: unknown, job: { company?: unknown; location?: unknown } = {}): string {
  const tidy = tidyTitle(title);
  let s = tidy.replace(HIRING, "");
  if (HEBREW.test(s)) s = s.replace(FOR_FIRM, "").replace(WANTED, "").replace(HIRES, "").replace(/^(?:משרת|משרה:?)\s+/, "");
  const cut = s.replace(FOR_WHOM, "").replace(WITH_ASK, (m, tail) => (ASK.test(tail) ? "" : m));
  if (cut.trim().length >= 4) s = cut;
  // Brackets with a requirement or a place: "(1-2 years of experience)", "(לפחות 3 שנות ניסיון)", "(Haifa & Northern Israel)".
  s = s.replace(/\s*\(([^()]*)\)/g, (m, inner) => (ASK.test(inner) || onlyPlace(inner) ? "" : m));

  const company = String(job.company ?? "").trim().toLowerCase();
  const town = String(job.location ?? "").split(/[,;]/)[0].trim().toLowerCase();
  const isPlace = (p: string) => onlyPlace(p) || (!!town && p.trim().toLowerCase() === town);
  const isCompany = (p: string) => !!company && company.length > 1 && p.trim().toLowerCase().replace(/\s*\(.*\)$/, "") === company.replace(/\s*\(.*\)$/, "");
  // The parts between " | " and " - " outside brackets: the first is the role, unless it is only the employer or a place.
  const parts = splitTop(s).map((p) => p.trim()).filter(Boolean);
  let kept = parts.filter((p, i) => !(isPlace(p) || isCompany(p) || (i > 0 && ASK.test(p))));
  if (!kept.length) kept = parts.slice(0, 1);
  // A place after a comma at the end of a part: "Engineer, Haifa".
  kept = kept.map((p) => p.replace(/,\s([^,]+)$/, (m, tail) => (isPlace(tail) ? "" : m)));
  // While too long, the last part that is not about the kind of position goes; then the brackets of those that are.
  const joined = () => kept.join(" - ");
  while (kept.length > 1 && joined().length > LONG) {
    const drop = [...kept.keys()].reverse().find((i) => i > 0 && !KIND.test(kept[i]));
    if (drop === undefined) break;
    kept.splice(drop, 1);
  }
  if (joined().length > LONG) kept = kept.map((p, i) => (i > 0 ? p.replace(/\s*\([^()]*\)/g, "") : p));
  const out = spacing(joined());
  return out.length >= 3 ? out : tidy;
}
