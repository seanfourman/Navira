// The serious design's words for the small parts and popups picked on 2026-11-28 (the popups and parts boards in
// user/mockups/navira-redesign): the where window, the dropdown list, the labels over buttons, the scrollbars and the
// short messages: t("serious.parts.<key>"). Hebrew is impersonal, with no maqaf and no dashes; English says the same.
import type { PageText } from "../serious-text";

const text: PageText = {
  he: {
    // The where window, a sheet from the side of the jobs page: the small line over its title, the note at its foot
    // and the way back.
    where: {
      kicker: "משרות · חיפוש",
      note: "כל שינוי נשמר מיד. Esc או לחיצה מחוץ לגיליון סוגרים אותו.",
      back: "חזרה למשרות",
    },
    // Whether what changed is saved (SaveNote, where it says so the whole time).
    saved: "הכל נשמר",
    saving: "בשמירה…",
    // What a red line is about, between its uprights.
    kind: { places: "מיקום", status: "סטטוס", profile: "פרופיל", search: "חיפוש", chat: "שיחה" },
    // Where one is on a ruler's marks, under the mark's name while its bar is held.
    markOf: "{i} מתוך {n}",
  },
  en: {
    where: {
      kicker: "Jobs · Search",
      note: "Every change saves at once. Esc or a click outside the sheet closes it.",
      back: "Back to jobs",
    },
    saved: "All saved",
    saving: "Saving…",
    kind: { places: "Places", status: "Status", profile: "Profile", search: "Search", chat: "Conversation" },
    markOf: "{i} of {n}",
  },
};
export default text;
