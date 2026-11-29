// The words for the intro screens picked on 2026-11-28 (the entry board in user/mockups/navira-redesign):
// t("serious.intro.<key>"). Hebrew is impersonal, with no maqaf and no dashes; English says the same.
import type { PageText } from "../serious-text";

const text: PageText = {
  he: {
    // Each step's title on the paper, the small line over it, its name in the big colour cell, and its name under its
    // circle on the track (short, eight of them fit across the cell).
    title: {
      download: "Navira במחשב שלך", hello: "ברוכים הבאים אל Navira", name: "איך קוראים לך?", ai: "עם איזה AI לעבוד?",
      cv: "קורות החיים שלך", search: "איפה מחפשים?", mail: "משרות במייל?", done: "ההיכרות הסתיימה", almost: "עוד כמה פרטים",
    },
    kicker: {
      download: "התוכנה במחשב", hello: "פתיחה", name: "שם", ai: "AI", cv: "קורות חיים", search: "חיפוש", mail: "מייל יומי", done: "סיום",
    },
    cell: {
      download: "הורדה", hello: "פתיחה", name: "שם", ai: "AI", cv: "קורות חיים", search: "חיפוש", mail: "מייל", done: "סיום",
    },
    track: {
      download: "הורדה", hello: "פתיחה", name: "שם", ai: "AI", cv: "קו״ח", search: "חיפוש", mail: "מייל", done: "סיום",
    },
    // Over the colour cell: which step of how many, and what all of them are.
    stepOf: "שלב {n} מתוך {total}",
    intro: "היכרות",
    // The opening's list of what the site does, with no one doing it, and the way in under it.
    points: {
      search: "חיפוש משרות שמתאימות לך, כל יום",
      rank: "דירוג לפי כמה שהן מתאימות",
      cv: "קורות חיים מותאמים לכל משרה",
      mail: "הכי מתאימות מגיעות אליך למייל",
      send: "למעסיק שולחים תמיד בעצמכם",
    },
    start: "קודם כמה פרטים קצרים. זה לוקח רק כמה דקות.",
    go: "להתחיל",
    connected: "מחובר",
    // The CV step: the bar over its conversation, and what the conversation is doing, in the paper's foot.
    convo: "השיחה · הכנת הפרופיל",
    working: "הקבצים נקראים והפרופיל נבנה. אפשר להמשיך בינתיים.",
    asks: "השיחה מחכה לתשובה שלך.",
    // The level's part of the search: how the level goes into what is searched.
    inQuery: "כך זה נכנס לחיפוש",
    // The daily email: its way on, and its app password help as a sheet from the side.
    enable: "כן, לשלוח לי",
    help: {
      kicker: "סיסמת אפליקציה",
      laptop: "העמוד של Google נפתח בחלון חדש. אחרי האישור, מקלידים כאן את 16 האותיות שמופיעות בו.",
      google: "לעמוד של Google",
    },
    // The end: the word ringed by hand, when the first search goes out, and the cells that sum up what was set.
    stamp: "מוכן",
    leaves: "החיפוש הראשון יוצא",
    missing: "נשאר עוד מה שכאן בצד. אפשר להשלים עכשיו, או אחר כך מדף הבית.",
    end: {
      search: "מחפשים", cv: "קורות חיים", ai: "AI", mail: "מייל יומי", name: "שם",
      missing: "חסר", off: "כבוי", fill: "להשלים",
      roles: "{n} תפקידים, {level}", oneRole: "תפקיד אחד, {level}",
      noPlace: "עוד לא נבחר איפה לחפש.", noRole: "עוד לא נבחר תפקיד.",
      built: "הפרופיל נבנה", reading: "הקבצים בקריאה", from: "מתוך {list}", fromTalk: "מהתשובות בשיחה",
      noProfile: "עוד אין פרופיל.",
      needAi: "צריך לחבר לפחות אחד.", backup: "וגם {name}, לגיבוי כשנגמרת המכסה",
      to: "אל {email}", mailOff: "אפשר להפעיל אותו בהגדרות.",
      noName: "השם עוד חסר.",
    },
  },
  en: {
    title: {
      download: "Navira is on your computer", hello: "Welcome to Navira", name: "What's your name?", ai: "Which AI to work with?",
      cv: "Your CV", search: "Where to look?", mail: "Jobs by email?", done: "Setup is complete", almost: "A few details left",
    },
    kicker: {
      download: "The program", hello: "Start", name: "Name", ai: "AI", cv: "CV", search: "Search", mail: "Daily email", done: "Done",
    },
    cell: {
      download: "Download", hello: "Start", name: "Name", ai: "AI", cv: "CV", search: "Search", mail: "Email", done: "Done",
    },
    track: {
      download: "Download", hello: "Start", name: "Name", ai: "AI", cv: "CV", search: "Search", mail: "Email", done: "Done",
    },
    stepOf: "Step {n} of {total}",
    intro: "Getting started",
    points: {
      search: "Jobs that fit you, searched every day",
      rank: "Ranked by how well they fit",
      cv: "A CV tailored to each one",
      mail: "The best ones sent to your email",
      send: "You always send to the employer yourself",
    },
    start: "First a few short details. It only takes a few minutes.",
    go: "Start",
    connected: "Connected",
    convo: "The conversation · building the profile",
    working: "The files are being read and the profile built. You can go on meanwhile.",
    asks: "The conversation is waiting for your answer.",
    inQuery: "How it goes into the search",
    enable: "Yes, email me",
    help: {
      kicker: "App password",
      laptop: "Google's page opens in a new window. Once confirmed, type the 16 letters Google shows here.",
      google: "To Google's page",
    },
    stamp: "Ready",
    leaves: "The first search goes out",
    missing: "What's beside is still to do. You can finish it now, or later from the home page.",
    end: {
      search: "Looking for", cv: "CV", ai: "AI", mail: "Daily email", name: "Name",
      missing: "Missing", off: "Off", fill: "Finish",
      roles: "{n} roles, {level}", oneRole: "One role, {level}",
      noPlace: "No place to search chosen yet.", noRole: "No role chosen yet.",
      built: "The profile is built", reading: "The files are being read", from: "From {list}", fromTalk: "From the answers in the conversation",
      noProfile: "No profile yet.",
      needAi: "Connect at least one.", backup: "and {name} as a backup when the quota runs out",
      to: "To {email}", mailOff: "The settings can turn it on.",
      noName: "The name is still missing.",
    },
  },
};
export default text;
