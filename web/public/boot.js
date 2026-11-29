// Runs before the first paint, ahead of the stylesheets: the theme and language picked last time, so the loading
// screen already shows in them, and the browser's own ground in that theme while the stylesheets come (index.html's
// color-scheme, the computer's theme until one is picked). ui/app.tsx keeps them in step after that. While the English version and the dark theme are off (the same two as
// LANGUAGES_ON and THEMES_ON in ui/app.tsx), it is Hebrew and light whatever was picked.
const LANGUAGES_ON = false;
const THEMES_ON = true;
try {
  const theme = THEMES_ON ? localStorage.getItem("theme") : "light";
  if (theme) {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="color-scheme"]')?.setAttribute("content", theme);
  }
  const lang = LANGUAGES_ON && localStorage.getItem("lang") === "en" ? "en" : "he";
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
} catch {
  // Storage is off; the page's defaults stand.
}
