// The serious design's words for the companies pages picked on 2026-11-28 (the remaining pages board in
// user/mockups/navira-redesign): t("serious.companies.<key>"). Hebrew is impersonal, with no maqaf and no dashes; English says
// the same.
import type { PageText } from "../serious-text";

const text: PageText = {
  he: {
    // Under the title: how many jobs, from everything found, and the list's order when there is more than one company.
    sub: "{n} משרות שמתאימות לך, מכל מה שנמצא.", subOne: "משרה אחת שמתאימה לך, מכל מה שנמצא.",
    order: "הכי הרבה משרות קודם.",
    // Over the big number at the title's side.
    allJobs: "משרות בכל החברות",
    // The list's columns: the best fit, the company, where its jobs are, and how many.
    cols: { fit: "התאמה", company: "חברה", where: "איפה", jobs: "משרות" },
    // Under a company's name: the one entry for the jobs whose employer isn't named, and a company none of whose jobs
    // has a score yet.
    unnamedNote: "משרות שבהן המעסיק לא כתוב",
    noScore: "עוד בלי ציון",
    // Nothing found yet, and while the smart search runs.
    aiTag: "AI · חיפוש חכם עם {ai}",
    runningText: "אפשר להמשיך בינתיים. מה שיימצא יופיע כאן.",
    runningSide: "מחפשים משרות…",
    // No company by the name searched: what was searched, and the way to clear it.
    searched: "החיפוש:",
    clear: "ניקוי החיפוש",
  },
  en: {
    sub: "{n} jobs that fit you, from everything found.", subOne: "One job that fits you, from everything found.",
    order: "The most jobs first.",
    allJobs: "Jobs at every company",
    cols: { fit: "Fit", company: "Company", where: "Where", jobs: "Jobs" },
    unnamedNote: "Jobs whose employer isn't named",
    noScore: "No score yet",
    aiTag: "AI · Smart search with {ai}",
    runningText: "Carry on meanwhile. What is found will show up here.",
    runningSide: "Searching for jobs…",
    searched: "Searched:",
    clear: "Clear the search",
  },
};
export default text;
