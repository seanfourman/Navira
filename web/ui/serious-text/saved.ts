// The serious design's words for its saved page (ui/serious-text.ts): t("serious.saved.<key>"). Hebrew is impersonal, with
// no maqaf and no dashes; English says the same.
import type { PageText } from "../serious-text";

const text: PageText = {
  he: {
    // The table's columns: the score, the job, its company, its area, when it was posted, where it was found, and for a
    // saved job when it was saved; the last column is the job's round buttons.
    cols: { score: "ציון", job: "משרה", company: "חברה", area: "אזור", posted: "פורסמה", source: "נמצאה ב", saved: "נשמרה", acts: "פעולות" },
    sortBy: "מיון לפי {col}",
    // In the company's column, where the posting doesn't name its employer.
    unnamed: "לא ידוע",
    // Whose a score is, short under its number, and in the key over the table.
    kind: { ai: "AI", auto: "אוטומטי", title: "הערכה" },
    legend: { ai: "ציון AI", auto: "ציון אוטומטי", title: "הערכה לפי הכותרת" },
    count: "{n} משרות", countOne: "משרה אחת",
    // The collections' menu: its head, the choice of all of them, and each collection's name and what it holds.
    lootHead: "{n} משרות, {k} אוספים",
    all: "הכל",
    rooms: "אוספים",
    piles: {
      gold: { name: "נבחרות", note: "המשרות הכי שוות עכשיו, אחת מכל חברה, לפי ציון, טריות ומקום." },
      gems: { name: "נסתרות", note: "טובות, ממקומות שמעטים מחפשים בהם." },
      hightech: { name: "הייטק", note: "בחברות הייטק ובתעשיות הביטחוניות." },
      lowtech: { name: "מחוץ להייטק", note: "פיתוח בבנקים, בביטוח, בבריאות ובמדינה." },
      fresh: { name: "טריות", note: "טובות שפורסמו היום או אתמול." },
      closing: { name: "נסגרות בקרוב", note: "כדאי להגיש עוד השבוע." },
      home: { name: "ליד הבית", note: "באזור של הבית." },
      ai: { name: "בינה מלאכותית", note: "למידת מכונה, ראייה ממוחשבת ואלגוריתמים." },
      grads: { name: "מסלולי בוגרים", note: "תוכניות ומשרות כניסה למסיימי תואר." },
      big: { name: "שמות גדולים", note: "חברות שכולם מכירים." },
      defense: { name: "ביטחוני", note: "התעשיות הביטחוניות." },
    },
    // A job's marks in its row, for the first two collections.
    flags: { gold: "נבחרת", gems: "נסתרת" },
    src: { careers: "אתר החברה", other: "אחר" },
    more: "עוד {n} משרות נטענות בגלילה", moreOne: "עוד משרה אחת נטענת בגלילה",
    roomEmpty: "אין כאן משרות כרגע.",
    emptyRunning: "אפשר להמשיך בינתיים. המשרות שיימצאו יופיעו כאן.",
    mineEmpty: "ליד כל משרה, בחיפוש וברשימת המשרות שנמצאו, יש כפתור שמירה.",
    toJobs: "לחיפוש משרות",
    noneText: "אפשר לנקות את הסינון, או לבחור אחרת באחת המילים שמעל הטבלה.",
  },
  en: {
    cols: { score: "Score", job: "Job", company: "Company", area: "Area", posted: "Posted", source: "Found on", saved: "Saved", acts: "Actions" },
    sortBy: "Sort by {col}",
    unnamed: "Unknown",
    kind: { ai: "AI", auto: "Auto", title: "Guess" },
    legend: { ai: "AI score", auto: "Automatic score", title: "A guess from the title" },
    count: "{n} jobs", countOne: "One job",
    lootHead: "{n} jobs, {k} collections",
    all: "All",
    rooms: "Collections",
    piles: {
      gold: { name: "Top picks", note: "The jobs worth the most right now, one per company, by score, freshness and place." },
      gems: { name: "Hidden finds", note: "Good ones from places few look." },
      hightech: { name: "High-tech", note: "At high-tech companies and the defense industries." },
      lowtech: { name: "Beyond high-tech", note: "Tech jobs at banks, insurers, health and government." },
      fresh: { name: "Fresh", note: "Good ones posted today or yesterday." },
      closing: { name: "Closing soon", note: "Worth applying this week." },
      home: { name: "Near home", note: "In the home area." },
      ai: { name: "AI", note: "Machine learning, computer vision and algorithms." },
      grads: { name: "Graduate tracks", note: "Programs and entry jobs for new graduates." },
      big: { name: "Big names", note: "Companies everyone knows." },
      defense: { name: "Defense", note: "The defense industries." },
    },
    flags: { gold: "Top pick", gems: "Hidden find" },
    src: { careers: "Company site", other: "Other" },
    more: "{n} more jobs load as you scroll", moreOne: "One more job loads as you scroll",
    roomEmpty: "No jobs here for now.",
    emptyRunning: "Carry on meanwhile. The jobs found will show up here.",
    mineEmpty: "Every job, in the search and in the list of jobs found, has a save button.",
    toJobs: "To the job search",
    noneText: "Clear the filters, or pick another choice in one of the words over the table.",
  },
};
export default text;
