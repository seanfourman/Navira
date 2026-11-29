// Runs before the first paint: the theme and language picked last time, so the loading screen already shows in them.
// ui/app.tsx keeps them in step after that. While the English version and the dark theme are off (the same two as
// LANGUAGES_ON and THEMES_ON in ui/app.tsx), it is Hebrew and light whatever was picked.
const LANGUAGES_ON = false;
const THEMES_ON = false;
try {
  const theme = THEMES_ON ? localStorage.getItem("theme") : "light";
  if (theme) document.documentElement.dataset.theme = theme;
  const lang = LANGUAGES_ON && localStorage.getItem("lang") === "en" ? "en" : "he";
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
} catch {
  // Storage is off; the page's defaults stand.
}
