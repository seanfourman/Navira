// The redone pages' own words, one file each (ui/serious-text/<page>.ts), so each page's
// words are kept with it (Sean 2026-11-27: the pages redone from the boards in user/mockups/navira-redesign). They
// are put into the dictionaries as serious.<page> (i18n.ts), and read as t("serious.<page>.<key>").
import apps from "./serious-text/apps";
import ask from "./serious-text/ask";
import chat from "./serious-text/chat";
import companies from "./serious-text/companies";
import docs from "./serious-text/docs";
import entry from "./serious-text/entry";
import intro from "./serious-text/intro";
import job from "./serious-text/job";
import notif from "./serious-text/notif";
import portals from "./serious-text/portals";
import profile from "./serious-text/profile";
import saved from "./serious-text/saved";
import parts from "./serious-text/parts";
import portfolio from "./serious-text/portfolio";
import settings from "./serious-text/settings";

export type PageText = { he: Record<string, any>; en: Record<string, any> };
export const PAGE_TEXT: Record<string, PageText> = { saved, portals, apps, chat, profile, settings, ask, parts, entry, intro, job, companies, portfolio, docs, notif };
