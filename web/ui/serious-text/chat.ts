// The words for its chat page (ui/serious-text.ts): t("serious.chat.<key>"). Hebrew is impersonal, with
// no maqaf and no dashes; English says the same.
import type { PageText } from "../serious-text";

const text: PageText = {
  he: {
    // The archive at the list's foot.
    archive: "ארכיון",
    // The box to write in, with no one named in it.
    newPlaceholder: "לשאול כל דבר, או להדביק קישור למשרה", message: "לשאול כל דבר",
    // The marks under a conversation's title.
    status: { waiting: "מחכה לתשובה", running: "בעבודה", error: "נעצר" },
    docs: "{n} מסמכים", docsOne: "מסמך אחד",
    linked: "{n} קבצים מקושרים", linkedOne: "קובץ אחד מקושר", linkedTitle: "קבצים מקושרים לשיחה", linkedMade: "נוצרו בשיחה", linkedSent: "צורפו לשיחה",
    // While the work goes on with no step to show, one word at a time, with no one doing it.
    musing: ["בחשיבה…", "בבדיקה…", "בקריאה…", "בחיפוש…", "בהשוואה…", "בסידור…", "בניתוח…", "בכתיבה…", "בשקילה…", "בדיוק…", "בעיבוד…", "בהכנה…"],
    // The step under way, its number at the end of the steps' line; the work being stopped; full access's name before
    // its note under the box; a conversation that isn't there.
    stepN: "צעד {n}", stopping: "בעצירה…", fullWarnLead: "גישה מלאה:", notFound: "השיחה לא נמצאה.",
    // The hiring panel's track (views/council.tsx): its name and line at the head, the seats as on Sean's board, the
    // ends of the track, each station's word, how it stands at the head's end, the result and the line under it.
    council: {
      kicker: "ועדת קבלה", title: "שבעה קוראים מנסים לדחות את קורות החיים", titleN: "{n} קוראים מנסים לדחות את קורות החיים",
      seats: { gate: "מערכת סינון", manager: "מנהלת גיוס", rival: "מועמד מתחרה", ceo: "מנכ\"ל", recruiter: "רכזת גיוס", teammate: "עמית לצוות", interrogator: "חוקר" },
      reader: "קורא", draft: "טיוטה", ready: "מוכן",
      pass: "עבר", rej: "נדחה", fixed: "תוקן", none: "לא ענה",
      reading: "בקריאה", of: "{k} מתוך {n}", fixing: "תיקון הסיבות", done: "הסתיים", stopped: "נעצר",
      sum: "{n} קוראים, {k} סיבות תוקנו", sumOne: "{n} קוראים, סיבה אחת תוקנה", sumFixed: "{n} קוראים, הסיבות תוקנו",
      sumClean: "{n} קוראים, כולם עברו", sumNoFix: "{n} קוראים, התיקונים לא נכתבו", sumNobody: "אף קורא לא ענה, והטיוטה המשיכה כמו שהיא",
      passed: "{n} עברו", passedOne: "אחד עבר", rejected: "{n} דחו", rejectedOne: "אחד דחה", silent: "{n} לא ענו", silentOne: "אחד לא ענה",
      gaps: "{n} נשארו פערים", gapsOne: "פער אחד נשאר",
      again: "מערכת הסינון קראה שוב אחרי התיקונים: {verdict}", againRun: "מערכת הסינון קוראת שוב אחרי התיקונים",
      reasons: "הסיבות לדחייה",
    },
    // The line over a new conversation's box, with no "we" and no "I" in it.
    hello: {
      morning: ["בוקר טוב, {name}", "בוקר טוב. מאיפה מתחילים?", "בוקר טוב. על מה עובדים היום?", "יום חדש. במה מתחילים?", "בוקר טוב, {name}. מה בתוכנית?"],
      noon: ["צהריים טובים, {name}", "צהריים טובים. במה ממשיכים?", "צהריים טובים. על מה עובדים?", "משרה, קורות חיים או הכנה לראיון?", "מה בתוכנית לאחר הצהריים?"],
      evening: ["ערב טוב, {name}", "ערב טוב. על מה עובדים הערב?", "ערב טוב. מאיפה ממשיכים?", "מה בתוכנית הערב?", "ערב טוב, {name}. על מה עובדים?"],
      night: ["שלום, {name}", "על מה עובדים הלילה?", "שלום. מאיפה מתחילים?", "אפשר להתחיל משאלה או מקישור למשרה", "שלום, {name}. מאיפה מתחילים?"],
      any: ["על מה עובדים היום?", "מה על הפרק?", "קורות חיים, משרה או ראיון?", "איזו משרה בודקים היום?"],
    },
  },
  en: {
    archive: "Archive",
    newPlaceholder: "Ask anything, or paste a link to a job", message: "Ask anything",
    status: { waiting: "Waiting for an answer", running: "Working", error: "Stopped" },
    docs: "{n} documents", docsOne: "One document",
    linked: "{n} linked files", linkedOne: "1 linked file", linkedTitle: "Files linked to the conversation", linkedMade: "Made in the conversation", linkedSent: "Sent in the conversation",
    musing: ["Thinking…", "Checking…", "Reading…", "Searching…", "Comparing…", "Sorting…", "Weighing…", "Writing…", "Sifting…", "Refining…", "Working…", "Preparing…"],
    stepN: "Step {n}", stopping: "Stopping…", fullWarnLead: "Full access:", notFound: "Conversation not found.",
    council: {
      kicker: "Hiring panel", title: "Seven readers try to reject the CV", titleN: "{n} readers try to reject the CV",
      seats: { gate: "Screening system", manager: "Hiring manager", rival: "Rival applicant", ceo: "CEO", recruiter: "Recruiter", teammate: "Teammate", interrogator: "Interrogator" },
      reader: "Reader", draft: "Draft", ready: "Ready",
      pass: "Passed", rej: "Rejected", fixed: "Fixed", none: "No answer",
      reading: "Reading", of: "{k} of {n}", fixing: "Fixing the reasons", done: "Done", stopped: "Stopped",
      sum: "{n} readers, {k} reasons fixed", sumOne: "{n} readers, 1 reason fixed", sumFixed: "{n} readers, the reasons fixed",
      sumClean: "{n} readers, all passed", sumNoFix: "{n} readers, the fixes were not written", sumNobody: "No reader answered, so the draft went on as it was",
      passed: "{n} passed", passedOne: "1 passed", rejected: "{n} rejected", rejectedOne: "1 rejected", silent: "{n} did not answer", silentOne: "1 did not answer",
      gaps: "{n} stayed gaps", gapsOne: "1 stayed a gap",
      again: "The screening system read it again after the fixes: {verdict}", againRun: "The screening system is reading it again after the fixes",
      reasons: "The reasons to reject",
    },
    hello: {
      morning: ["Good morning, {name}", "Good morning. Where to start?", "Good morning. What's on today?", "A new day. Where to start?", "Good morning, {name}. What's the plan?"],
      noon: ["Good afternoon, {name}", "Good afternoon. What's next?", "Good afternoon. What's on today?", "A job, a CV or interview prep?", "What's the plan for the afternoon?"],
      evening: ["Good evening, {name}", "Good evening. What's on tonight?", "Good evening. Where to pick up?", "What's the plan for tonight?", "Good evening, {name}. What's on?"],
      night: ["Hello, {name}", "What's on tonight?", "Hello. Where to start?", "Start with a question or a link to a job", "Hello, {name}. Where to start?"],
      any: ["What's on today?", "What's on the table?", "A CV, a job, or an interview?", "Which job to look at today?"],
    },
  },
};
export default text;
