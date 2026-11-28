// The serious design's words for the entry screens picked on 2026-11-28 (the entry board in user/mockups/navira-redesign):
// t("serious.entry.<key>"). Hebrew is impersonal, with no maqaf and no dashes; English says the same.
import type { PageText } from "../serious-text";

const text: PageText = {
  he: {
    // The sign-in's top line: where the page is reached from.
    onPc: "התוכנה פועלת במחשב הזה", onSite: "באתר, דרך האינטרנט",
    // The small line over each screen's heading (the date on the plain sign-in).
    labelNew: "חשבון חדש", labelRemote: "התחברות מרחוק", labelMenu: "מתפריט החשבון", labelOther: "ממחשב אחר", labelPc: "במחשב הזה",
    // The Mac's install on the site's "pc" screen, and the copied state on the offline screen's band.
    macLabel: "ב-Mac:", macFallback: "ואם ההעתקה לא עבדה:", copied: "הועתק",
    // Said while waiting, with no one speaking (the board's words).
    joinBusy: "מחפשים את החשבון ומעבירים את המידע שלו. זה יכול לקחת כמה דקות.",
    opening: "החשבון נפתח…",
    // The grey line under a field while the account is made, one sentence each.
    hint: {
      least: "לפחות {n} תווים.", more: "עוד {n} תווים.", one: "עוד תו אחד.", name: "בלי שם המשתמש בתוך הסיסמה.",
      common: "סיסמה נפוצה מדי. בוחרים אחרת?", good: "סיסמה חזקה.", differs: "זו לא אותה סיסמה.", ready: "אפשר ליצור חשבון.",
    },
  },
  en: {
    onPc: "The program is running on this computer", onSite: "On the site, over the internet",
    labelNew: "New account", labelRemote: "Remote sign-in", labelMenu: "From the account menu", labelOther: "From another computer", labelPc: "On this computer",
    macLabel: "On a Mac:", macFallback: "If copying didn't work:", copied: "Copied",
    joinBusy: "Finding the account and bringing its data over. This can take a few minutes.",
    opening: "Opening the account…",
    hint: {
      least: "At least {n} characters.", more: "{n} more characters.", one: "1 more character.", name: "No username in the password.",
      common: "Too common. Pick another?", good: "A strong password.", differs: "That's not the same password.", ready: "Ready to create the account.",
    },
  },
};
export default text;
