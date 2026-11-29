// The words for the new jobs the live alerts tell, in the site (Sean 2026-11-29, his picks of the notifications boards):
// the bell in the header and its panel, the band that comes down from the header, and the page of new jobs at /new
// (ui/notices.tsx, views/new-serious.tsx). Read as t("serious.notif.<key>"). Hebrew is impersonal, with no maqaf and
// no dashes; English says the same.
import type { PageText } from "../serious-text";

const text: PageText = {
  he: {
    bell: "התראות", bellNew: "התראות, {n} משרות חדשות", bellOne: "התראות, משרה חדשה אחת",
    // The panel's head: how many are new since the user last looked, and the way to mark them read.
    headNone: "עוד אין משרות חדשות", headRead: "הכל נקרא", headOne: "משרה חדשה אחת מאז הביקור האחרון", headMany: "{n} משרות חדשות מאז הביקור האחרון",
    readAll: "סימון הכל כנקרא", toPage: "לעמוד המשרות החדשות",
    empty: "כשההתראות החיות ימצאו משרה חדשה, היא תופיע כאן.", emptyOff: "ההתראות החיות כבויות. אפשר להפעיל אותן בהגדרות.",
    // A job's group, beside it, and the page's filters by them.
    groups: { hitech: "חברת הייטק", known: "מעסיק מוכר", other: "אחר" },
    filters: { all: "הכל", hitech: "חברות הייטק", known: "מעסיקים מוכרים", other: "אחר" },
    // How long ago a job was told.
    ago: { now: "עכשיו", minute: "לפני דקה", minutes: "לפני {n} דקות", hour: "לפני שעה", twoHours: "לפני שעתיים", hours: "לפני {n} שעות", yesterday: "אתמול", days: "לפני {n} ימים" },
    // The band from the header: one new job, or several at once.
    tag: "משרה חדשה", tagMany: "משרות חדשות", open: "פתיחה", save: "שמירה", saved: "נשמרה",
    many: "{n} משרות חדשות", more: "ועוד {n}", band: "משרה חדשה פורסמה",
    // The page.
    title: "המשרות החדשות",
    text: "כל משרה חדשה שההתראות החיות מצאו בשלושים הימים האחרונים, לפי היום שבו נמצאה. מה שעוד לא נפתח מסומן בירוק.",
    checkedNow: "נבדק עכשיו, ושוב כל {every} דקות", checkedMinute: "נבדק לפני דקה, ושוב כל {every} דקות", checkedMinutes: "נבדק לפני {n} דקות, ושוב כל {every} דקות",
    checkedAt: "נבדק בשעה {time}, ושוב כל {every} דקות", checkedSoon: "הבדיקה הראשונה תתחיל בדקה הקרובה",
    off: "ההתראות החיות כבויות", offText: "ההתראות החיות כבויות, ולכן לא נוספות לכאן משרות חדשות.", toSettings: "להפעלה בהגדרות",
    days: { today: "היום", yesterday: "אתמול", earlier: "מוקדם יותר" },
    dayNone: "אין משרות", dayOne: "משרה אחת", dayMany: "{n} משרות", range: "{from} עד {to}",
    unreadNone: "הכל נפתח", unreadOne: "משרה אחת עוד לא נפתחה", unreadMany: "{n} משרות עוד לא נפתחו",
    weekdays: ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"],
    emptyTitle: "עוד אין כאן משרות", emptyText: "כל משרה חדשה שההתראות החיות ימצאו תופיע כאן, עם השעה שבה נמצאה.",
    noneOfKind: "אין בשלושים הימים האחרונים משרות מהסוג הזה.",
    loading: "טוען את המשרות החדשות",
  },
  en: {
    bell: "Notifications", bellNew: "Notifications, {n} new jobs", bellOne: "Notifications, one new job",
    headNone: "No new jobs yet", headRead: "All read", headOne: "One new job since the last visit", headMany: "{n} new jobs since the last visit",
    readAll: "Mark all as read", toPage: "To the new jobs page",
    empty: "When the live alerts find a new job, it will show here.", emptyOff: "The live alerts are off. They can be turned on in the settings.",
    groups: { hitech: "High-tech company", known: "Known employer", other: "Other" },
    filters: { all: "All", hitech: "High-tech companies", known: "Known employers", other: "Other" },
    ago: { now: "Now", minute: "A minute ago", minutes: "{n} minutes ago", hour: "An hour ago", twoHours: "Two hours ago", hours: "{n} hours ago", yesterday: "Yesterday", days: "{n} days ago" },
    tag: "New job", tagMany: "New jobs", open: "Open", save: "Save", saved: "Saved",
    many: "{n} new jobs", more: "and {n} more", band: "A new job was published",
    title: "New jobs",
    text: "Every new job the live alerts found in the last thirty days, by the day it was found. What hasn't been opened yet is marked in green.",
    checkedNow: "Checked just now, and again every {every} minutes", checkedMinute: "Checked a minute ago, and again every {every} minutes", checkedMinutes: "Checked {n} minutes ago, and again every {every} minutes",
    checkedAt: "Checked at {time}, and again every {every} minutes", checkedSoon: "The first check starts within a minute",
    off: "The live alerts are off", offText: "The live alerts are off, so no new jobs are added here.", toSettings: "Turn them on in the settings",
    days: { today: "Today", yesterday: "Yesterday", earlier: "Earlier" },
    dayNone: "No jobs", dayOne: "One job", dayMany: "{n} jobs", range: "{from} to {to}",
    unreadNone: "All opened", unreadOne: "One job not opened yet", unreadMany: "{n} jobs not opened yet",
    weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    emptyTitle: "No jobs here yet", emptyText: "Every new job the live alerts find will show here, with the time it was found.",
    noneOfKind: "No jobs of this kind in the last thirty days.",
    loading: "Loading the new jobs",
  },
};

export default text;
