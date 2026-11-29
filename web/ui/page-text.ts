// The redone pages' own words, one file each (ui/page-text/<page>.ts), so each page's
// words are kept with it (Sean 2026-11-27: the pages redone from the boards in user/mockups/navira-redesign). They
// are put into the dictionaries as navira.<page> (i18n.ts), and read as t("navira.<page>.<key>").
import apps from "./page-text/apps";
import ask from "./page-text/ask";
import chat from "./page-text/chat";
import companies from "./page-text/companies";
import docs from "./page-text/docs";
import entry from "./page-text/entry";
import intro from "./page-text/intro";
import job from "./page-text/job";
import notif from "./page-text/notif";
import portals from "./page-text/portals";
import profile from "./page-text/profile";
import saved from "./page-text/saved";
import parts from "./page-text/parts";
import portfolio from "./page-text/portfolio";
import settings from "./page-text/settings";

export type PageText = { he: Record<string, any>; en: Record<string, any> };
export const PAGE_TEXT: Record<string, PageText> = { saved, portals, apps, chat, profile, settings, ask, parts, entry, intro, job, companies, portfolio, docs, notif };
