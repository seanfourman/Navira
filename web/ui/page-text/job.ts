// The words for the job pages picked on 2026-11-28 (the remaining pages board in
// user/mockups/navira-redesign): t("navira.job.<key>"). Hebrew is impersonal, with no maqaf and no dashes; English says
// the same.
import type { PageText } from "../page-text";

const text: PageText = {
  he: {
    unnamed: "לא ידוע",
    next: "הצעד הבא",
    // The line under the title, from the facts the posting gives.
    sumKindLevel: "{kind} ברמת {level}", sumLevel: "ברמת {level}",
    sumYears: { none: "בלי ניסיון קודם", range: "{min} עד {max} שנות ניסיון", exact: "{n} שנות ניסיון", one: "שנת ניסיון אחת", min: "{min} שנות ניסיון ומעלה", oneUp: "שנת ניסיון ומעלה", max: "עד {max} שנות ניסיון" },
    sumNumber: "מספר משרה {n}", sumFound: "נמצאה ב{site}", sumPosted: "פורסמה {date}",
    yearsRange: "{min} עד {max} שנים",
    applied: "הגשת למשרה הזאת בתאריך {date}",
    // The facts under the title.
    aiScore: "ציון AI", autoScore: "ציון אוטומטי",
    payRange: "{min} עד {max}", payAs: "{per}, כפי שכתוב במשרה", payAsNone: "כפי שכתוב במשרה",
    area: { near: "אזור מועדף", ok: "אזור מקובל", edge: "אזור גבולי", far: "מחוץ לאזורים שנבחרו", unknown: "אזור לא ברור" },
    closesToday: "נסגרת היום", closesTomorrow: "נסגרת מחר", closesIn: "נסגרת בעוד {n} ימים", closesPast: "המועד כבר עבר",
    // The line of facts under the title (option 1 "שורת עובדות", 2026-11-30): the small counts under each.
    reasons: "בעד {good}, נגד {bad}", autoSub: "לפי הכישורים, הניסיון, התפקיד והאזור",
    officeDays: "{n} ימים במשרד", officeDay: "יום אחד במשרד", skillsOf: "{have} מתוך {n}",
    // The parts of the page.
    fitSide: "ניתוח AI", autoSide: "ציון אוטומטי, בלי AI",
    must: "חובה", plus: "יתרון", have: "יש לך", notHave: "לא בפרופיל",
    facts: "פרטים", factsSide: "מה שהמשרה כותבת", aboutSide: "במילים של המשרה", rawCap: "טקסט שעוד לא סודר",
    // The page's other states.
    aiLabel: "ניתוח AI", notReadLabel: "דף שלא נקרא",
    missingLabel: "לא נמצאה", missingTitle: "המשרה לא נמצאה כאן.", missingText: "אולי היא נפתחה במחשב אחר.",
    outdatedLabel: "צריך הפעלה מחדש", outdatedTitle: "התוכנה במחשב עוד לא מכירה דפי משרות.", outdatedText: "אחרי הפעלה מחדש היא תכיר. בינתיים אפשר לפתוח את המשרה באתר.",
  },
  en: {
    unnamed: "Unknown",
    next: "Next step",
    sumKindLevel: "{kind}, at {level} level", sumLevel: "at {level} level",
    sumYears: { none: "no experience needed", range: "{min} to {max} years of experience", exact: "{n} years of experience", one: "one year of experience", min: "{min}+ years of experience", oneUp: "1+ year of experience", max: "up to {max} years of experience" },
    sumNumber: "job number {n}", sumFound: "found on {site}", sumPosted: "posted {date}",
    yearsRange: "{min} to {max} years",
    applied: "You applied to this job on {date}",
    aiScore: "AI score", autoScore: "Automatic score",
    payRange: "{min} to {max}", payAs: "{per}, as the job states", payAsNone: "As the job states",
    area: { near: "a preferred area", ok: "an acceptable area", edge: "a borderline area", far: "outside your areas", unknown: "an unclear area" },
    closesToday: "Closes today", closesTomorrow: "Closes tomorrow", closesIn: "Closes in {n} days", closesPast: "The date has passed",
    reasons: "{good} for, {bad} against", autoSub: "From the skills, years, role and area",
    officeDays: "{n} days in the office", officeDay: "One day in the office", skillsOf: "{have} of {n}",
    fitSide: "AI analysis", autoSide: "Automatic, with no AI",
    must: "Required", plus: "Advantage", have: "You have it", notHave: "Not in your profile",
    facts: "Details", factsSide: "What the job says", aboutSide: "In the job's own words", rawCap: "Text not tidied yet",
    aiLabel: "AI analysis", notReadLabel: "Not read",
    missingLabel: "Not found", missingTitle: "This job isn't here.", missingText: "Maybe it was opened on another computer.",
    outdatedLabel: "Needs a restart", outdatedTitle: "The program on the computer doesn't know job pages yet.", outdatedText: "Once it is started again, it will. Meanwhile the job can be opened on its site.",
  },
};
export default text;
