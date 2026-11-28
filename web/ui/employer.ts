// Whether a job names its employer (Sean 2026-11-27: "אתה יכול לעשות משהו גנרי כשאין שם למעסיק?"). A posting that keeps
// its employer to itself still has something in that place: what the board puts there ("- חסוי -", "חברה דיסקרטית",
// "Confidential Careers"), or what the search wrote down in place of a name ("Employer not named - cybersecurity
// startup, Ramat Gan (Gotfriends 121068)", "Log-On Software (client not named)", "Stealth SU"). A list shows one plain
// word for all of them; the text itself stays as it was, for the job's own page and for /apply.
const UNNAMED = [
  /^[\s\-–—_.?]*$/,
  /\b(?:not named|unnamed|undisclosed|not disclosed|confidential|anonymous)\b/i,
  /^\s*(?:unknown|n\/?a|none|stealth(?: su| startup| mode)?)\s*$/i,
  /חסוי|דיסקרט|לא צוין|לא מצוין|לא ידוע/,
];

export const unnamed = (company: unknown): boolean => typeof company !== "string" || UNNAMED.some((re) => re.test(company));
