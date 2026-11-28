// The serious design's words for the portfolio pages picked on 2026-11-28 (the remaining pages board in
// user/mockups/navira-redesign): t("serious.portfolio.<key>"). Hebrew is impersonal, with no maqaf and no dashes; English says
// the same.
import type { PageText } from "../serious-text";

const text: PageText = {
  he: {
    // The line at the top of the ink band: how many projects, and when the portfolio was last written.
    count: "{n} פרויקטים", countOne: "פרויקט אחד",
    updated: "עודכן לאחרונה: {date}",
    // No portfolio yet, and what building one takes.
    empty: "המערכת עוברת על GitHub ועל התיקיות שבוחרים, בוחרת את הפרויקטים ששווה להראות, וכותבת לכל אחד עמוד עם תמונות וסרטון.",
    quota: "זה צורך מהמכסה שלך אצל {ai}.",
    // The portfolio's own conversation at work on it, or waiting for an answer.
    building: "תיק העבודות בבנייה…", buildingNote: "הכל קורה בשיחה, ולפני כל בחירה יש שאלה.",
    waiting: "השיחה מחכה לתשובה שלך", waitingNote: "בשיחה מחכה שאלה, ומיד אחרי התשובה העבודה ממשיכה.",
    // A project's README or launch video while the AI works on it, before the way to its conversation.
    atWork: "{what} בעבודה",
    // The projects left out, in one quiet line, and the word that unrolls why.
    left: "{n} פרויקטים לא נכנסו לתיק:", leftOne: "פרויקט אחד לא נכנס לתיק:",
    why: "למה",
    // What failed, before the reason the server gave.
    siteFailed: "פתיחת האתר נכשלה: {e}", readFailed: "תיק העבודות לא נקרא: {e}",
    // Between the months a project was made in, on a card written in this language ("פבר׳ עד ספט׳ 2025").
    to: "עד",
  },
  en: {
    count: "{n} projects", countOne: "One project",
    updated: "Last updated {date}",
    empty: "Goes through your GitHub and the folders you choose, picks the projects worth showing, and writes a page for each, with pictures and a video.",
    quota: "This takes from your {ai} allowance.",
    building: "The portfolio is being built…", buildingNote: "It all happens in the conversation, with a question before each choice.",
    waiting: "The conversation is waiting for your answer", waitingNote: "A question waits in the conversation, and the work goes on right after the answer.",
    atWork: "{what} at work",
    left: "{n} projects left out:", leftOne: "One project left out:",
    why: "Why",
    siteFailed: "Opening the site failed: {e}", readFailed: "The portfolio could not be read: {e}",
    to: "to",
  },
};
export default text;
