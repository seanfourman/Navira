// The serious design's words for its chat page (ui/serious-text.ts): t("serious.chat.<key>"). Hebrew is impersonal, with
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
    // While the work goes on with no step to show, one word at a time, with no one doing it.
    musing: ["בחשיבה…", "בבדיקה…", "בקריאה…", "בחיפוש…", "בהשוואה…", "בסידור…", "בניתוח…", "בכתיבה…", "בשקילה…", "בדיוק…", "בעיבוד…", "בהכנה…"],
    // The conversation's own notes as a ledger's entries (Ledger in chat-serious.tsx): each one's kind, in the margin.
    ledger: {
      limit: "מגבלה", switched: "החלפה", login: "התחברות", error: "שגיאה", done: "סיום", working: "בעבודה", aside: "ברקע",
      file: "קובץ", full: "גישה מלאה", note: "הערה", missing: "לא נמצאה",
    },
    // Where the step under way stands among the turn's steps; the steps that failed, at the end of their line; a failed
    // step's own mark; and the work being stopped.
    stepOf: "צעד {n} מתוך {of}", failedOne: "צעד אחד נכשל", failedMany: "{n} צעדים נכשלו", failed: "נכשל", stopping: "בעצירה…",
    // A conversation that isn't there.
    missing: { title: "השיחה לא נמצאה.", note: "אולי היא נמחקה, או שהייתה זמנית.", go: "לשיחה חדשה" },
    // The line over a new conversation's box, as the cute design's (chat.hello) with no "we" and no "I" in it.
    hello: {
      morning: ["בוקר טוב, {name}", "בוקר טוב. מאיפה מתחילים?", "קפה ראשון, משרה ראשונה?", "יום חדש, משרות חדשות", "בוקר, {name}. מה בתוכנית?"],
      noon: ["צהריים טובים, {name}", "חצי יום מאחור. מה הלאה?", "צהריים טובים. על מה עובדים?", "הפסקת צהריים? אפשר להספיק משהו קטן", "אז מה עושים אחר הצהריים?"],
      evening: ["ערב טוב, {name}", "ערב טוב. מה מספיקים הערב?", "עוד משימה אחת לפני שהיום נגמר?", "ערב רגוע, זמן טוב למשרה אחת", "ערב, {name}. על מה עובדים?"],
      night: ["עדיין ערים, {name}?", "לילה שקט. מה על הפרק?", "ינשופי לילה?", "שעה טובה לחשוב בשקט", "לילה, {name}. מתחילים?"],
      any: ["על מה עובדים היום?", "מה על הפרק?", "קורות חיים, משרה או ראיון?", "איזו משרה כובשים היום?"],
    },
  },
  en: {
    archive: "Archive",
    newPlaceholder: "Ask anything, or paste a link to a job", message: "Ask anything",
    status: { waiting: "Waiting for an answer", running: "Working", error: "Stopped" },
    docs: "{n} documents", docsOne: "One document",
    musing: ["Thinking…", "Checking…", "Reading…", "Searching…", "Comparing…", "Sorting…", "Weighing…", "Writing…", "Sifting…", "Refining…", "Working…", "Preparing…"],
    ledger: {
      limit: "Limit", switched: "Switch", login: "Sign in", error: "Error", done: "Done", working: "Working", aside: "Background",
      file: "File", full: "Full access", note: "Note", missing: "Not found",
    },
    stepOf: "Step {n} of {of}", failedOne: "One step failed", failedMany: "{n} steps failed", failed: "Failed", stopping: "Stopping…",
    missing: { title: "Conversation not found.", note: "It may have been deleted, or it was temporary.", go: "New conversation" },
    hello: {
      morning: ["Good morning, {name}", "Good morning. Where to start?", "First coffee, first job?", "New day, new jobs", "Morning, {name}. What's the plan?"],
      noon: ["Good afternoon, {name}", "Half the day done. What's next?", "Good afternoon. What's on today?", "Lunch break? There's time for something small", "So, what's on for the afternoon?"],
      evening: ["Good evening, {name}", "Good evening. What gets done tonight?", "One more thing before the day ends?", "A quiet evening, a good time for one job", "Evening, {name}. What's on?"],
      night: ["Still up, {name}?", "A quiet night. What's on the table?", "Night owl?", "A good hour to think in peace", "Night, {name}. Ready to start?"],
      any: ["What's on today?", "What's on the table?", "A CV, a job, or an interview?", "Which job is it today?"],
    },
  },
};
export default text;
