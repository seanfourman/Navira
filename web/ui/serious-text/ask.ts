// The serious design's words for asking before something is done (ui/ask.tsx, Sean 2026-11-28: the popups board,
// "לשאול לפני" option ב): t("serious.ask.<key>"). Hebrew is impersonal, with no maqaf and no dashes; English says
// the same. Each ask is its question (q), a line on what follows (note) and the action's pill (go); what it is about
// (a name) is the caller's.
import type { PageText } from "../serious-text";

const text: PageText = {
  he: {
    cancel: "ביטול",
    // Out of a conversation's ⋯ and a project's (views/chat.tsx).
    thread: { q: "למחוק את השיחה?", note: "אי אפשר להחזיר שיחה שנמחקה.", go: "מחיקה" },
    project: { q: "למחוק את הפרויקט?", note: "השיחות שבו יישארו ברשימה.", go: "מחיקה" },
    // On the settings page (views/settings-serious.tsx): the grade sheet, the daily run now, phone access.
    transcript: { q: "להסיר את גיליון הציונים?", note: "אפשר להעלות אותו שוב בכל זמן.", go: "הסרה" },
    run: { q: "להריץ עכשיו?", note: "זה צורך מכסת Claude, בערך 10 דקות לכל משרה.", go: "הרצה עכשיו" },
    phone: { q: "לכבות את הגישה מהטלפון?", note: "אפשר להפעיל אותה שוב אחר כך.", go: "כיבוי" },
  },
  en: {
    cancel: "Cancel",
    thread: { q: "Delete this conversation?", note: "A deleted conversation can't be brought back.", go: "Delete" },
    project: { q: "Delete this project?", note: "Its conversations stay in the list.", go: "Delete" },
    transcript: { q: "Remove the transcript?", note: "It can be uploaded again at any time.", go: "Remove" },
    run: { q: "Run now?", note: "It uses Claude usage, about 10 minutes per job.", go: "Run now" },
    phone: { q: "Turn off phone access?", note: "It can be turned on again later.", go: "Turn off" },
  },
};
export default text;
