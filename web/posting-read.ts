// A job's own words, read from where each site keeps them, for the ranking (ranker.ts fetchPosting) and the job page
// (postings.ts). Most pages show their posting as text, which posting_guard.py reads. Others draw it in the browser
// from data in the page (Comeet, Apple), give a clean copy written for Google (schema.org's JobPosting), or keep it
// behind their own public list (Greenhouse's API), and a Telegram post is read from its embed. Each reader here only
// finds that HTML and the facts beside it (job type, place, dates); posting_guard.py still cleans every word of it,
// hidden content and all, before anything reads it.
import { BEZEQ_JOBS, ELBIT_FILE, GOV_FEED, hotVacancies, jsonAt, MOD_JOBS, odataDay, textBlocks, type TextList } from "./boards";

// What a site says about a job besides its words, in its own data; the AI fills what's missing (postings.ts).
export type Salary = { text?: string; min?: number; max?: number; currency?: string; unit?: string };
export type Facts = {
  employment?: "full_time" | "part_time" | "student" | "internship" | "contract" | "temporary";
  workMode?: "onsite" | "hybrid" | "remote";
  level?: "intern" | "entry" | "mid" | "senior" | "lead";
  posted?: string; deadline?: string; salary?: Salary; jobNumber?: string;
};
// A posting found in a page's data: its HTML, sections already headed where the site splits it, and its facts.
// flat is a description with its line breaks taken out (AllJobs' copy for Google runs its lines together), which
// the page's own text reads better than; its facts still count.
export type Found = { html: string; facts: Facts; flat?: boolean };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
  if (e[0] !== "#") return ENTITIES[e.toLowerCase()] ?? m;
  const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
});
const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const day = (v: unknown) => /^\d{4}-\d{2}-\d{2}/.exec(String(v ?? ""))?.[0];
const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
// A part under its heading; an empty part has neither.
const section = (title: string, body: string) => (body.replace(/<[^>]*>/g, "").trim() ? `<h2>${escape(title)}</h2>${body}` : "");
// Plain text with line breaks as HTML, for a site that gives its parts as text.
const asHtml = (text: string) => (/<\/?[a-z][^>]*>/i.test(text) ? text : `<p>${escape(text).replace(/\r?\n/g, "<br>")}</p>`);

export function employmentOf(v: unknown): Facts["employment"] {
  const s = (Array.isArray(v) ? v[0] : str(v)).toLowerCase();
  if (/intern/.test(s)) return "internship";
  if (/student|סטודנט/.test(s)) return "student";
  if (/part|חלקית/.test(s)) return "part_time";
  if (/full|מלאה/.test(s)) return "full_time";
  if (/contract|freelance/.test(s)) return "contract";
  if (/temp/.test(s)) return "temporary";
  return undefined;
}
export function workModeOf(v: unknown): Facts["workMode"] {
  const s = str(v).toLowerCase();
  return /remote|telecommute/.test(s) ? "remote" : /hybrid/.test(s) ? "hybrid" : /on.?site|office/.test(s) ? "onsite" : undefined;
}
export function levelOf(v: unknown): Facts["level"] {
  const s = str(v).toLowerCase();
  if (/intern/.test(s)) return "intern";
  if (/entry|junior|graduate|associate/.test(s)) return "entry";
  if (/lead|principal|staff|director|manager|executive|head/.test(s)) return "lead";
  if (/senior|\bsr\b/.test(s)) return "senior";
  if (/mid|intermediate/.test(s)) return "mid";
  return undefined;
}
const clean = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== "")) as T;

// The cleaned text as lines: blank ones gone, and a mark left alone on its line (a list item whose words are in a
// paragraph of their own) joined to the words after it.
export function markedLines(text: string): string[] {
  const out: string[] = [];
  let mark = "";
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (!line) continue;
    if (line === "##" || line === "•") { mark = mark || `${line} `; continue; }
    out.push(mark && !/^(## |• )/.test(line) ? mark + line : line);
    mark = "";
  }
  return out;
}

// ---------- the part of a page that holds its job ----------

// A page read whole, with no data of its own for the job, still carries its menus, its header and footer, and lists
// of other jobs. Its job is the part most of its words are in: the page as a tree, with what is never the job left out
// (scripts and styles, hidden elements, the head, nav, header, footer and aside, and blocks named as menus, banners,
// cookie notices, sharing or related jobs, unless one holds half the page's words, as a wrapper named
// "content-footer-wrapper" does), then from the body down into the child that holds most of its words that aren't
// links, while one does; inside that, blocks mostly of links go too. Null when no part has a posting's words, and the
// whole page is read as before. posting_guard.py still cleans every word of what is kept.
type PageNode = { name: string; attrs: string; kids: (PageNode | string)[]; out?: boolean };
const VOID_TAGS = new Set(["br", "img", "input", "meta", "link", "hr", "wbr", "source", "area", "base", "col", "embed", "param", "track"]);
const BLOCK_TAGS = new Set(["p", "div", "li", "ul", "ol", "h1", "h2", "h3", "h4", "h5", "h6", "tr", "section", "article", "header", "footer", "table", "thead", "tbody", "blockquote", "pre", "dd", "dt", "dl", "nav", "main", "aside", "figure", "form", "fieldset", "address", "td", "th"]);
const ENDS_ITSELF = new Set(["p", "li", "dd", "dt", "tr", "td", "th", "option"]);
// What may stand in a page's head. Anything else opening there ends the head, as browsers read it: a page that never
// closed its head had its whole body read inside it, as chrome.
const HEAD_KIDS = new Set(["title", "meta", "link", "base", "style", "script", "noscript", "template"]);
const CHROME_TAGS = new Set(["head", "nav", "header", "footer", "aside", "button", "select", "dialog", "label"]);
const CHROME_ROLES = /^(navigation|banner|contentinfo|complementary|dialog|alertdialog|menu|menubar|search)$/i;
const CHROME_NAMES = /(^|[\s_-])(nav|navbar|navigation|menu|menus|topbar|footer|header|breadcrumbs?|cookies?|consent|banner|sidebar|share|sharing|social|related|recommended|similar|modal|popup|login|signup|newsletter|skip|advert)(?=$|[\s_-])/i;
// A block named for the job itself stays, whatever else its name says ("job-header", "position-details"), but for a
// site's own offer beside it ("job-upgrade-box", a box to sign up or download the app).
const JOB_NAMES = /job|position|vacanc|posting|description|משרה/i;
const PROMO_NAMES = /upgrade|upsell|promo|subscribe|download-app|app-banner/i;
// The posting's words, at least, for a part to be taken for it.
const MIN_PART = 200;
// How much of its parent's words a child must hold to be gone down into, and what may be: a box of the page's (a site's
// own elements too, as Google's c-wiz), never a paragraph, a list, a heading or words, whose heading and other parts
// beside it are the posting too.
const DOMINANT = 0.8;
const TEXTUAL = new Set(["p", "ul", "ol", "dl", "li", "dd", "dt", "h1", "h2", "h3", "h4", "h5", "h6", "pre", "blockquote", "span", "a", "b", "strong", "em", "i", "u", "small", "code", "font"]);

const attrOf = (attrs: string, name: string) => {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i").exec(attrs);
  return m ? m[1] ?? m[2] ?? m[3] ?? "" : "";
};
// Hidden by its attribute, its style, or the classes Bootstrap and Tailwind hide with, unless another of its classes
// shows it on a wider screen ("d-none d-lg-block", "hidden md:flex").
const hiddenClass = (classes: string[]) =>
  classes.some((c) => c === "sr-only" || c === "visually-hidden" || c === "invisible")
  || (classes.includes("d-none") && !classes.some((c) => /^d-(?:sm|md|lg|xl|xxl)-(?!none)/.test(c)))
  || (classes.includes("hidden") && !classes.some((c) => /^(?:sm|md|lg|xl|2xl):(?!hidden)/.test(c)));
// The hidden attribute by its name, not a value with the word in it (style="overflow: hidden !important").
const hiddenNode = (attrs: string) =>
  /(?:^|\s)hidden(?=[\s=/]|$)/i.test(attrs.replace(/"[^"]*"|'[^']*'/g, '""')) || /^true$/i.test(attrOf(attrs, "aria-hidden"))
  || /display\s*:\s*none|visibility\s*:\s*hidden/i.test(attrOf(attrs, "style")) || hiddenClass(attrOf(attrs, "class").split(/\s+/));
// Never the job, by what it is: hidden, or a page's chrome by its tag or its role. The page itself, its html and its
// body, is never out: sites hide it until their scripts run, and it is still the page.
const chromeTag = (n: PageNode) => n.name !== "html" && n.name !== "body"
  && (hiddenNode(n.attrs) || CHROME_TAGS.has(n.name) || CHROME_ROLES.test(attrOf(n.attrs, "role")));
// Chrome by its name only, which a wrapper of the whole page can carry too.
const chromeName = (n: PageNode) => {
  const names = `${attrOf(n.attrs, "class")} ${attrOf(n.attrs, "id")}`;
  return PROMO_NAMES.test(names) || (CHROME_NAMES.test(names) && !JOB_NAMES.test(names));
};

// The tags of a page in order, read as browsers read them: a quote opens a value only after "=", so a stray one (AllJobs'
// head has `crossorigin"/>`) doesn't run its tag on through half the page. A "<" whose tag never ends is words.
function* tagsIn(markup: string): Generator<{ at: number; end: number; close: boolean; name: string; attrs: string }> {
  const open = /<(\/?)([a-zA-Z][\w:-]*)/g;
  for (let m = open.exec(markup); m; m = open.exec(markup)) {
    let i = m.index + m[0].length;
    let end = -1;
    let unclosed = false;
    while (i < markup.length) {
      const c = markup[i];
      if (c === ">") { end = i; break; }
      if (c === "=") {
        let j = i + 1;
        while (j < markup.length && /\s/.test(markup[j])) j++;
        if (markup[j] === '"' || markup[j] === "'") {
          const shut = markup.indexOf(markup[j], j + 1);
          if (shut < 0) { unclosed = true; break; }
          i = shut + 1;
          continue;
        }
      }
      i++;
    }
    if (end < 0) {
      if (!unclosed) return;
      open.lastIndex = m.index + 1;
      continue;
    }
    yield { at: m.index, end: end + 1, close: m[1] === "/", name: m[2], attrs: markup.slice(m.index + m[0].length, end) };
    open.lastIndex = end + 1;
  }
}

function pageTree(html: string): PageNode {
  const markup = html.replace(/<!--[\s\S]*?(?:-->|$)/g, " ").replace(/<(script|style|noscript|svg|template|iframe|object)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, " ");
  const root: PageNode = { name: "#root", attrs: "", kids: [] };
  const stack: PageNode[] = [root];
  const top = () => stack[stack.length - 1];
  let pos = 0;
  for (const tag of tagsIn(markup)) {
    if (tag.at > pos) top().kids.push(markup.slice(pos, tag.at));
    pos = tag.end;
    const name = tag.name.toLowerCase();
    if (tag.close) {
      // A closer ends its own element and all left open inside it; one with no opener is ignored, as browsers do.
      for (let i = stack.length - 1; i > 0; i--) if (stack[i].name === name) { stack.length = i; break; }
      continue;
    }
    const node: PageNode = { name, attrs: tag.attrs, kids: [] };
    const head = stack.findIndex((s) => s.name === "head");
    if (head > 0 && !HEAD_KIDS.has(name)) stack.length = head;
    if (VOID_TAGS.has(name)) { top().kids.push(node); continue; }
    if (ENDS_ITSELF.has(name) && top().name === name) stack.pop();
    else if (BLOCK_TAGS.has(name) && top().name === "p") stack.pop();
    top().kids.push(node);
    stack.push(node);
  }
  if (pos < markup.length) top().kids.push(markup.slice(pos));
  return root;
}

export function mainContent(html: string): string | null {
  const root = pageTree(html);
  const each = (n: PageNode, visit: (n: PageNode) => void) => {
    visit(n);
    if (!n.out) for (const k of n.kids) if (typeof k !== "string") each(k, visit);
  };
  each(root, (n) => { n.out = chromeTag(n); });
  // Each element's words outside links and inside them, its out elements' none.
  const weight = new Map<PageNode, { text: number; links: number }>();
  const weigh = (n: PageNode, link: boolean): { text: number; links: number } => {
    let text = 0;
    let links = 0;
    if (!n.out) {
      const inLink = link || n.name === "a";
      for (const k of n.kids) {
        if (typeof k === "string") {
          const len = decode(k).replace(/\s+/g, " ").trim().length;
          if (inLink) links += len; else text += len;
        } else {
          const w = weigh(k, inLink);
          text += w.text;
          links += w.links;
        }
      }
    }
    const w = { text, links };
    weight.set(n, w);
    return w;
  };
  weigh(root, false);
  // Then what is chrome by its name, unless it holds half the page's words, and the words weighed again without it.
  const page = weight.get(root)!.text;
  each(root, (n) => { if (n !== root && chromeName(n) && weight.get(n)!.text < page / 2) n.out = true; });
  weigh(root, false);
  // The body, through what is in: one inside something out was never weighed. An element never weighed has no words.
  const find = (n: PageNode, name: string): PageNode | null => {
    if (n.name === name) return n;
    if (n.out) return null;
    for (const k of n.kids) if (typeof k !== "string") { const f = find(k, name); if (f) return f; }
    return null;
  };
  const words = (n: PageNode) => weight.get(n)?.text ?? 0;
  let part = find(root, "body") ?? root;
  for (;;) {
    const total = words(part);
    let best: PageNode | null = null;
    for (const k of part.kids) if (typeof k !== "string" && !k.out && (!best || words(k) > words(best))) best = k;
    if (!best || TEXTUAL.has(best.name) || words(best) < DOMINANT * total) break;
    part = best;
  }
  if (part.out || words(part) < MIN_PART) return null;
  // Inside it, a block of more words in links than out of them, and not many of either, is a list of links.
  const linky = (n: PageNode) => {
    const w = weight.get(n);
    return Boolean(w && BLOCK_TAGS.has(n.name) && w.links > w.text && w.text < MIN_PART);
  };
  const write = (n: PageNode): string => {
    if (n.out || (n !== part && linky(n))) return "";
    const inner = n.kids.map((k) => (typeof k === "string" ? k : write(k))).join("");
    if (n.name === "#root") return inner;
    if (VOID_TAGS.has(n.name)) return `<${n.name}${n.attrs}>`;
    return `<${n.name}${n.attrs}>${inner}</${n.name}>`;
  };
  return write(part);
}

// ---------- a job board's own boxes for its job ----------

// Some job boards show one job with no data of their own for it, inside a page that a list of other jobs, menus and
// forms outweigh, so the part with most words isn't the job's (dialog.co.il's "similar jobs" are longer than its job).
// Each of these keeps its job in the same named boxes on every job's page: its title, its place, its words and its
// number, read from there as a site's data is. A page without those boxes is read as before.
// The elements under one that pass a test, in the page's order, not looking inside one that passed.
const findAll = (n: PageNode, test: (k: PageNode) => boolean): PageNode[] =>
  n.kids.flatMap((k) => (typeof k === "string" ? [] : test(k) ? [k] : findAll(k, test)));
const findOne = (n: PageNode, test: (k: PageNode) => boolean): PageNode | null => findAll(n, test)[0] ?? null;
const hasClass = (n: PageNode, name: string) => attrOf(n.attrs, "class").split(/\s+/).includes(name);
const rawWords = (n: PageNode): string => n.kids.map((k) => (typeof k === "string" ? k : ` ${rawWords(k)} `)).join("");
const wordsOf = (n: PageNode | null) => (n ? decode(rawWords(n)).replace(/\s+/g, " ").trim() : "");
// An element as HTML again, without what is never the job inside it (hidden, a button, a form's label: chromeTag) and
// what skip names.
const htmlOf = (n: PageNode, skip: (k: PageNode) => boolean = () => false): string => {
  if (VOID_TAGS.has(n.name)) return `<${n.name}${n.attrs}>`;
  const inner = n.kids.map((k) => (typeof k === "string" ? k : chromeTag(k) || skip(k) ? "" : htmlOf(k, skip))).join("");
  return `<${n.name}${n.attrs}>${inner}</${n.name}>`;
};
// A job's number from the words that give it ("מס' משרה: 155294").
const numberIn = (text: string) => /\d{3,12}/.exec(text)?.[0];
// The words a board's job must have at least, for its box to be taken for the posting.
const MIN_BOARD = 80;

// Gotfriends (gotfriends.co.il/jobslobby/<field>/<role>/<n>/): the job's item in "positionItem", its title the h1, and
// in "item_content" its place, its parts ("desc", each under its heading) and its number ("career_num"), then the
// buttons to send a CV ("bottom").
export function gotfriendsPosting(html: string): Found | null {
  const item = findOne(pageTree(html), (n) => hasClass(n, "positionItem"));
  const title = item && findOne(item, (n) => n.name === "h1");
  const content = item && findOne(item, (n) => hasClass(n, "item_content"));
  if (!title || !content) return null;
  if (findAll(content, (n) => hasClass(n, "desc")).map(wordsOf).join(" ").length < MIN_BOARD) return null;
  const body = htmlOf(content, (n) => hasClass(n, "bottom") || hasClass(n, "career_num"));
  return { html: `<h1>${escape(wordsOf(title))}</h1>${body}`, facts: clean<Facts>({ jobNumber: numberIn(wordsOf(findOne(content, (n) => hasClass(n, "career_num")))) }) };
}

// Dialog (dialog.co.il/high-tech/jobs/jobpage?positionId=<n>): the title in the page's head ("title_head") with the
// role and place under it ("job_info"), and the job's box ("job_box"): its words on the right (the role, what it asks,
// the company), the buttons, sharing and a salary table for the role in general on the left, and its number ("job_no").
export function dialogPosting(html: string): Found | null {
  const root = pageTree(html);
  const title = findOne(root, (n) => n.name === "h1" && hasClass(n, "title_head"));
  const box = findOne(root, (n) => hasClass(n, "job_box"));
  const words = box && findOne(box, (n) => hasClass(n, "right"));
  if (!title || !box || !words || wordsOf(words).length < MIN_BOARD) return null;
  const info = findOne(root, (n) => hasClass(n, "job_info"));
  return { html: `<h1>${escape(wordsOf(title))}</h1>${info ? htmlOf(info) : ""}${htmlOf(words)}`, facts: clean<Facts>({ jobNumber: numberIn(wordsOf(findOne(box, (n) => hasClass(n, "job_no")))) }) };
}

// Matrix (matrix.co.il/jobs/משרה/<slug>/): in "jobs-results", the title (h1) and the one job's item ("job-item", its
// number in its job-id): a button to keep it and the number again, its title as a link, its area, its words, more
// details behind a button ("job-more", often only the word "דרישות:"), and the button to send a CV. A list of jobs
// has many items, and isn't one job's page.
export function matrixPosting(html: string): Found | null {
  const results = findOne(pageTree(html), (n) => hasClass(n, "jobs-results"));
  const items = results ? findAll(results, (n) => hasClass(n, "job-item")) : [];
  if (!results || items.length !== 1) return null;
  const item = items[0];
  const title = findOne(results, (n) => n.name === "h1") ?? findOne(item, (n) => hasClass(n, "job-title"));
  const moreIsEmpty = (n: PageNode) => !wordsOf(findOne(n, (k) => hasClass(k, "job-more-content"))).replace(/^[^:]{1,30}:/, "").trim();
  const body = htmlOf(item, (n) => hasClass(n, "add-to-my-jobs-id") || hasClass(n, "job-title") || hasClass(n, "job-buttons") || (hasClass(n, "job-more") && moreIsEmpty(n)));
  if (!title || pageWords(body).replace(/\s+/g, " ").trim().length < MIN_BOARD) return null;
  return { html: `<h1>${escape(wordsOf(title))}</h1>${body}`, facts: clean<Facts>({ jobNumber: numberIn(attrOf(item.attrs, "job-id")) }) };
}

// An element's words outside its links (a box whose only words are a link to more of the site's pages has none).
const ownWords = (n: PageNode): string => decode(n.kids.map((k) => (typeof k === "string" ? k : k.name === "a" ? " " : ` ${ownWords(k)} `)).join("")).replace(/\s+/g, " ").trim();

// AllJobs (alljobs.co.il/Search/UploadSingle.aspx?JobID=<n>): the job's box ("job-box-container<n>"), other jobs' boxes
// after it. In it: forms to report or delete the job and their messages, hidden until asked; the title and employer
// ("job-content-top-title"); its places ("job-content-top-location", one, or several behind a click) and job type; its
// words ("job-content-top-desc", beside one that is only a link to the employer's other jobs); then the buttons to
// apply. Its copy for Google runs its lines together (jsonLdPosting's flat), so only that copy's facts are taken, when
// it is this job's. A job written in English has its boxes' names end in "-ltr". A job its employer took down keeps its
// box, its title and place, without its words, under "משרה זו סומנה ע"י המעסיק כלא אקטואלית יותר", its parts named
// "-not-actual": closed.
export function alljobsPosting(html: string, url: string): Found | "closed" | null {
  const id = /[?&]JobID=(\d{1,12})(?:&|#|$)/i.exec(url)?.[1];
  const box = id ? findOne(pageTree(html), (n) => attrOf(n.attrs, "id") === `job-box-container${id}`) : null;
  if (!id || !box) return null;
  if (findOne(box, (n) => /-not-actual(\s|$)/.test(attrOf(n.attrs, "class"))) || /כלא\s+אקטואלית/.test(wordsOf(box))) return "closed";
  const named = (base: string) => (n: PageNode) => hasClass(n, base) || hasClass(n, `${base}-ltr`);
  const head = findOne(box, named("job-content-top-title"));
  const title = head && findOne(head, (n) => /^h[1-3]$/.test(n.name));
  const words = findAll(box, named("job-content-top-desc")).filter((n) => ownWords(n).length >= MIN_BOARD);
  if (!title || !words.length) return null;
  const employer = wordsOf(findOne(head!, (n) => hasClass(n, "T14")));
  const where = findOne(box, named("job-content-top-location"));
  const places = where ? findAll(where, (n) => n.name === "a").map(wordsOf).filter(Boolean) : [];
  const place = places.length ? `מיקום המשרה: ${places.join(", ")}` : wordsOf(where);
  const kind = wordsOf(findOne(box, named("job-content-top-type")));
  const lines = [employer, place, kind].filter(Boolean).map((l) => `<p>${escape(l)}</p>`).join("");
  const ld = jsonLdPosting(html, 0);
  return { html: `<h1>${escape(wordsOf(title))}</h1>${lines}${words.map((n) => htmlOf(n)).join("")}`, facts: clean<Facts>({ ...(ld?.facts.jobNumber === id ? ld.facts : {}), jobNumber: id }) };
}

// Nisha (nisha.co.il/job/<n>/): the title ("job-title") with its facts under it ("job-details": place, company size,
// pay, region), then in "section-content" its description, requirements and company ("job-desc", "job-requirements",
// "job-company"), its number ("job-id", the site's order number, not the address's), its day ("job-date", 22/10/2026) and
// links to refer a friend or send a CV; other jobs after it. A closed job's address sends to the home page
// (/?notify=closed-job), whose popup says "המשרה הזו כבר נסגרה": closed.
export function nishaPosting(html: string): Found | "closed" | null {
  const root = pageTree(html);
  const title = findOne(root, (n) => n.name === "h1" && hasClass(n, "job-title"));
  if (!title) {
    const popup = findOne(root, (n) => hasClass(n, "closed-job") && hasClass(n, "popup-container"));
    return popup && closedNotice(wordsOf(popup)) ? "closed" : null;
  }
  const content = findOne(root, (n) => hasClass(n, "section-content") && Boolean(findOne(n, (k) => hasClass(k, "job-desc"))));
  if (!content || wordsOf(content).length < MIN_BOARD) return null;
  const details = findOne(root, (n) => n.name === "ul" && hasClass(n, "job-details"));
  const body = htmlOf(content, (n) => ["job-id", "job-date", "send-to-friend", "send-resume"].some((c) => hasClass(n, c)));
  return {
    html: `<h1>${escape(wordsOf(title))}</h1>${details ? htmlOf(details) : ""}${body}`,
    facts: clean<Facts>({ jobNumber: numberIn(wordsOf(findOne(content, (n) => hasClass(n, "job-id")))), posted: ddmmyyyy(wordsOf(findOne(content, (n) => hasClass(n, "job-date")))) }),
  };
}

// Shapir (shapir.co.il/משרות/<slug>-<n>/): a job's address sends to the list of all its jobs (/דרושים/#job-<id>), each
// job a box ("job-collapsible") whose share links hold the job's own address, the box found by it (its title can carry
// a newer number than the address's). In the box: the title, its place and job type, a button to open its words, its
// words ("collapse", their "top"), then a button to send a CV and the share links.
export function shapirPosting(html: string, url: string): Found | null {
  // Only a whole address counts: a button's "#" is the page's own.
  const pathOf = (href: string) => { try { return /^https?:\/\//i.test(href) ? decodeURIComponent(new URL(href).pathname).toLowerCase().replace(/\/+$/, "") : ""; } catch { return ""; } };
  const want = pathOf(url);
  if (!want) return null;
  const box = findAll(pageTree(html), (n) => hasClass(n, "job-collapsible"))
    .find((b) => findAll(b, (n) => n.name === "a").some((a) => pathOf(attrOf(a.attrs, "data-url") || attrOf(a.attrs, "href")) === want));
  const toggler = box && findOne(box, (n) => hasClass(n, "collapse-toggler"));
  const title = toggler && findOne(toggler, (n) => n.name === "p");
  const collapse = box && findOne(box, (n) => hasClass(n, "collapse"));
  const words = collapse && findOne(collapse, (n) => hasClass(n, "top"));
  if (!toggler || !title || !words || wordsOf(words).length < MIN_BOARD) return null;
  const facts = findAll(toggler, (n) => hasClass(n, "group") && attrOf(n.attrs, "role") !== "button").map(wordsOf).filter(Boolean);
  const name = wordsOf(title);
  return {
    html: `<h1>${escape(name)}</h1>${facts.length ? `<ul>${facts.map((f) => `<li>${escape(f)}</li>`).join("")}</ul>` : ""}${htmlOf(words)}`,
    facts: clean<Facts>({ jobNumber: /משרה\s+(?:מס['׳]?\s*)?(\d{2,8})\s*$/.exec(name)?.[1] }),
  };
}

// schema.org's JobPosting, the copy of a job a page writes for Google: its description and its facts. Only a
// description long enough to be the posting itself counts, as some sites put a line or two there.
export function jsonLdPosting(html: string, minChars = 300): Found | null {
  for (const m of html.matchAll(/<script[^>]*type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: unknown;
    try { data = JSON.parse(m[1].trim()); } catch { continue; }
    const items = [data].flat().flatMap((d: any) => (Array.isArray(d?.["@graph"]) ? d["@graph"] : [d]));
    for (const it of items as any[]) {
      if (![it?.["@type"]].flat().includes("JobPosting")) continue;
      let description = str(it.description);
      if (/&lt;\/?[a-z]/i.test(description)) description = decode(description);
      // A line break escaped twice, standing alone between two tags (Lever's "</p>\n<p>"), which would be a line of its own.
      description = description.replace(/>(?:\s|\\n)*\\n(?:\s|\\n)*</g, ">\n<");
      if (description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length < minChars) continue;
      const pay = it.baseSalary?.value ?? {};
      const salary = clean<Salary>({ min: Number(pay.minValue ?? pay.value) || undefined, max: Number(pay.maxValue) || undefined, currency: str(it.baseSalary?.currency) || undefined, unit: str(pay.unitText).toLowerCase() || undefined });
      return {
        html: asHtml(description),
        flat: !/<[a-z][^>]*>|\n/i.test(description),
        facts: clean<Facts>({
          employment: employmentOf(it.employmentType), workMode: /telecommute/i.test(str(it.jobLocationType)) ? "remote" : undefined,
          posted: day(it.datePosted), deadline: day(it.validThrough), salary: salary.min || salary.max ? salary : undefined,
          jobNumber: str(it.identifier?.value ?? (typeof it.identifier === "string" ? it.identifier : "")) || undefined,
        }),
      };
    }
  }
  return null;
}

// The days schema.org's JobPosting gives, however short its description: when the job was posted and until when it
// is open (validThrough), which a page keeps for Google even when its job's words are elsewhere. A job a year old,
// found today, says so here.
export function jsonLdDates(html: string): Pick<Facts, "posted" | "deadline"> {
  for (const m of html.matchAll(/<script[^>]*type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: unknown;
    try { data = JSON.parse(m[1].trim()); } catch { continue; }
    const items = [data].flat().flatMap((d: any) => (Array.isArray(d?.["@graph"]) ? d["@graph"] : [d]));
    const it = (items as any[]).find((x) => [x?.["@type"]].flat().includes("JobPosting"));
    if (it) return clean<Facts>({ posted: day(it.datePosted), deadline: day(it.validThrough) });
  }
  return {};
}

// What a page says when its job is closed, in Hebrew or English: the site's own notice, a whole phrase of it, never a
// word like "closed" alone, which a posting can use of anything ("until the position is filled" is an open job's).
const CLOSED_NOTICE = [
  /המשרה\s+(?:הזאת\s+|הזו\s+|הזה\s+)?(?:כבר\s+)?(?:סגורה|נסגרה|אוישה|הוסרה|אינה\s+פעילה|לא\s+פעילה|אינה\s+זמינה|לא\s+זמינה|אינה\s+קיימת)/,
  /משרה\s+זו\s+(?:כבר\s+)?(?:סגורה|נסגרה|אוישה|הוסרה|אינה\s+פעילה|לא\s+פעילה|אינה\s+זמינה)/,
  /\bno\s+longer\s+accepting\s+applications\b/i,
  /\bthis\s+(?:job|position|posting|vacancy|role|opening|job\s+posting)\s+(?:is\s+|has\s+been\s+)?(?:no\s+longer\s+(?:available|active|open)|closed|expired|removed|filled)\b/i,
  /\b(?:job|position|posting)\s+is\s+no\s+longer\s+available\b/i,
  /\bposition\s+may\s+have\s+been\s+(?:closed|removed|filled)\b/i,
  // A recruiting system's page for a job it no longer has, its company's page with no jobs on it (Comeet's: "Thanks
  // for your interest in {{company.name}}. We're sorry, but there are currently no open positions.").
  /\bthere\s+are\s+(?:currently\s+)?no\s+open\s+(?:positions|jobs|roles)\b/i,
  /\bwe\s+(?:don'?t|do\s+not)\s+have\s+any\s+open\s+(?:positions|jobs|roles)\b/i,
  /אין\s+(?:כרגע|כעת|לנו\s+כרגע)\s+משרות\s+פתוחות|אין\s+משרות\s+פתוחות\s+(?:כרגע|כעת)/,
];
export const closedNotice = (text: string) => CLOSED_NOTICE.some((re) => re.test(text));

// Whether words name a job: one part of its title at least (a title is often two, "Analyst | Investments", which a
// page writes apart), compared without case, marks or spaces, and without Hebrew's "/ת" and "/ית" endings. A part
// shorter than five letters is no name.
const plain = (s: unknown) => String(s ?? "").toLowerCase().replace(/\/(?:ת|ה|ית|יות)(?=[^\p{L}]|$)/gu, "").replace(/[^\p{L}\p{N}]+/gu, "");
export const namesJob = (text: string, title: string) => {
  const parts = [title, ...title.split(/\s[-–—|]\s|[|()[\],]|\s[-–—]|[-–—]\s/)].map(plain).filter((p) => p.length >= 5);
  if (!parts.length) return false;
  const words = plain(text);
  return parts.some((p) => words.includes(p));
};
// Everything a page shows or keeps, its tags gone and its characters decoded: its title, its headings, its data. A
// job's own page names the job somewhere in it even when the part read as its posting doesn't (postings.ts recheck).
export const pageWords = (html: string) => decode(html.replace(/<[^>]+>/g, " "));

// A Comeet position's page: its data (POSITION_DATA, given its value well after it is declared) holds each part
// of the posting under its own name, with its job type, level and place of work.
export function comeetPosting(html: string): Found | null {
  const at = html.search(/POSITION_DATA\s*=\s*\{/);
  if (at < 0) return null;
  let p: any;
  try { p = JSON.parse(jsonAt(html, html.indexOf("{", at)) || "null"); } catch { return null; }
  const details = [...(p?.custom_fields?.details ?? [])].sort((a: any, b: any) => Number(a?.order ?? 0) - Number(b?.order ?? 0));
  const body = details.map((d: any) => section(str(d?.name), asHtml(str(d?.value)))).join("");
  if (!body) return null;
  return { html: body, facts: clean<Facts>({ employment: employmentOf(p.employment_type), workMode: workModeOf(p.workplace_type), level: levelOf(p.experience_level), posted: day(p.time_updated) }) };
}

// Apple's job page: the job is in the page's router data, a JSON text inside a script, with its summary,
// description and qualifications as text.
export function applePosting(html: string): Found | null {
  const at = html.indexOf("__staticRouterHydrationData");
  const open = at < 0 ? -1 : html.indexOf('JSON.parse("', at);
  if (open < 0) return null;
  let i = open + 'JSON.parse("'.length;
  for (; i < html.length && html[i] !== '"'; i++) if (html[i] === "\\") i++;
  let data: unknown;
  try { data = JSON.parse(JSON.parse(html.slice(open + 'JSON.parse('.length, i + 1))); } catch { return null; }
  const find = (v: any, depth = 0): any => {
    if (!v || typeof v !== "object" || depth > 12) return null;
    if (typeof v.postingTitle === "string" && (v.jobSummary || v.description)) return v;
    for (const x of Object.values(v)) { const got = find(x, depth + 1); if (got) return got; }
    return null;
  };
  const job = find(data);
  if (!job) return null;
  const parts: [string, unknown][] = [["Summary", job.jobSummary], ["Description", job.description], ["Minimum Qualifications", job.minimumQualifications], ["Preferred Qualifications", job.preferredQualifications]];
  const body = parts.map(([title, text]) => section(title, asHtml(str(text)))).join("");
  return body ? { html: body, facts: clean<Facts>({ posted: day(job.postDateInGMT ?? job.postingDate), jobNumber: str(job.jobNumber) || undefined }) } : null;
}

// A Telegram post, from its embed (t.me/<channel>/<post>?embed=1): the message's own words and when it was sent.
export function telegramPosting(html: string): Found | null {
  const start = html.search(/<div[^>]*class="[^"]*tgme_widget_message_text[^"]*"[^>]*>/);
  if (start < 0) return null;
  const from = html.indexOf(">", start) + 1;
  let depth = 1;
  let i = from;
  for (const m of html.slice(from).matchAll(/<(\/?)div\b[^>]*>/gi)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) { i = from + m.index!; break; }
  }
  const body = depth === 0 ? html.slice(from, i) : "";
  return body.replace(/<[^>]+>/g, "").trim() ? { html: `<p>${body}</p>`, facts: clean<Facts>({ posted: day(/<time[^>]*datetime="([^"]+)"/.exec(html)?.[1]) }) } : null;
}
// The job's own page a Telegram post links to, where the post is only a teaser ("Press here to apply") or a list of a
// few jobs with a link each ("Junior roles: 5 new roles", stored a job each): a link in its words to one job's page on a
// site of this closed list, without its tracking words, read in the post's place one step and no further (ranker.ts
// readPosting), and kept only when that page names the job. Of the post's links, the one whose words name the job
// (each job's title is its link in a list); with none such, the post's only link, when it has one link to the web and
// that is it; else none. Any other link stays unread, a shortener's (bit.ly, grnh.se) too.
// Each site with the path of one job's page, so a company's page of all its jobs (comeet.com/jobs/<company>/<id>) isn't
// taken for the job: the recruiting systems, LinkedIn's job view, and the job pages of the boards and employers the
// channels link to that read (checked 2026-11-29 on 34 posts: Amazon's and Drushim's). Not Workday's (an empty page
// drawn in the browser, its job service refusing a plain request), Rafael's (a robots' challenge), Eightfold's (drawn in
// the browser) or Secret Hunter's (the same), which would only cost a fetch for nothing.
const JOB_PAGES: [RegExp, RegExp][] = [
  [/(^|\.)comeet\.(com|co)$/, /^\/jobs\/[^/]+\/[^/]+\/[^/]+\/[^/?]+/],
  [/(^|\.)greenhouse\.io$/, /\/jobs\/\d+/],
  [/(^|\.)lever\.co$/, /^\/[^/]+\/[0-9a-f]{8}-[0-9a-f-]{27}/i],
  [/(^|\.)ashbyhq\.com$/, /^\/[^/]+\/[0-9a-f]{8}-[0-9a-f-]{27}/i],
  [/(^|\.)workable\.com$/, /\/j\/[0-9A-F]{6,}/i],
  [/(^|\.)smartrecruiters\.com$/, /^\/[^/]+\/\d{6,}/],
  [/(^|\.)hibob\.com$/, /\/jobs\/[0-9a-f-]{8,}/i],
  [/(^|\.)breezy\.hr$/, /^\/p\/[^/?]+/],
  [/(^|\.)recruitee\.com$/, /^\/o\/[^/?]+/],
  [/(^|\.)teamtailor\.com$/, /\/jobs\/\d+/],
  [/(^|\.)bamboohr\.com$/, /\/careers\/\d+|\/jobs\/view\.php\?id=\d+/],
  [/(^|\.)jobvite\.com$/, /\/job\/[A-Za-z0-9]{6,}/],
  [/(^|\.)icims\.com$/, /\/jobs\/\d+/],
  [/(^|\.)linkedin\.com$/, /^\/jobs\/view\/[^/?]*\d/],
  [/^amazon\.jobs$/, /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?jobs\/\d+/i],
  [/(^|\.)drushim\.co\.il$/, /^\/job\/\d+/],
];
// The role a channel's title names, without the " at <company>" it writes after it ("IC Package Layout Engineer at
// Mobileye"), which the job's own page doesn't: the words its link and its page are matched by.
export function roleOf(title: string, company = "") {
  const m = /^(.{5,}?)\s+at\s+([^,|()]{1,60})$/i.exec(title.trim());
  const flat = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  return m && (!flat(company) || flat(m[2]) === flat(company)) ? m[1] : title;
}
export function telegramJobLink(html: string, title = ""): string {
  const jobs: { url: string; words: string }[] = [];
  const web = new Set<string>();
  for (const m of html.matchAll(/<a\s[^>]*?href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    // Telegram writes a link's & as &amp;amp; at times.
    let href = m[1];
    while (href.includes("&amp;")) href = href.replace(/&amp;/g, "&");
    let u: URL;
    try { u = new URL(href); } catch { continue; }
    if (!/^https?:$/.test(u.protocol)) continue;
    const host = u.hostname.toLowerCase();
    if (/(^|\.)(t\.me|telegram\.me|telegram\.org)$/.test(host)) continue;
    // Without the channel's tracking words, which some of these sites' robots.txt turn away (comeet's does).
    for (const key of [...u.searchParams.keys()]) if (/^(utm_|src$|ref$|fbclid$|gclid$|coref$)/i.test(key)) u.searchParams.delete(key);
    u.hash = "";
    const url = u.toString();
    web.add(url);
    if (!JOB_PAGES.some(([site, page]) => site.test(host) && page.test(u.pathname + u.search))) continue;
    if (!jobs.some((j) => j.url === url)) jobs.push({ url, words: pageWords(m[2]) });
  }
  const named = title ? jobs.find((j) => namesJob(j.words, title)) : undefined;
  return named?.url ?? (jobs.length === 1 && web.size === 1 ? jobs[0].url : "");
}
export const telegramEmbed = (url: string) => {
  const m = /^https?:\/\/(?:www\.)?t\.me\/(?:s\/)?([A-Za-z0-9_]{3,64})\/(\d{1,12})(?:[/?#]|$)/.exec(url);
  return m ? `https://t.me/${m[1]}/${m[2]}?embed=1&mode=tme` : "";
};

// Greenhouse keeps its job pages from robots and gives the same job through its public API, which the portals
// check already reads for the list (boards.ts).
export const greenhouseApi = (url: string) => {
  const m = /^https?:\/\/(?:job-boards|boards)\.greenhouse\.io\/([A-Za-z0-9_-]{1,80})\/jobs\/(\d{1,15})(?:[/?#]|$)/.exec(url);
  return m ? `https://boards-api.greenhouse.io/v1/boards/${m[1]}/jobs/${m[2]}` : "";
};
export function greenhousePosting(json: string): Found | null {
  let j: any;
  try { j = JSON.parse(json); } catch { return null; }
  const content = decode(str(j?.content));
  if (!content.replace(/<[^>]+>/g, "").trim()) return null;
  return { html: content, facts: clean<Facts>({ posted: day(j.first_published ?? j.updated_at), deadline: day(j.application_deadline) }) };
}

// Ness's job pages (ness-tech.co.il/careers/job/<n>) fill in their posting from the site's job service, which its
// robots.txt leaves open and the portals check reads for the list (boards.ts): the job's title, then its description,
// its lines broken at <BR>, and its day ("05/11/2026").
export const nessApi = (url: string) => {
  const m = /^https?:\/\/(?:www\.)?ness-tech\.co\.il\/careers\/job\/(\d{1,9})(?:[/?#]|$)/.exec(url);
  return m ? `https://www.ness-tech.co.il/careers/api/Careers/GetOrderDetails/?orderId=${m[1]}` : "";
};
export function nessPosting(json: string): Found | null {
  let j: any;
  try { j = JSON.parse(json); } catch { return null; }
  const body = decode(str(j?.posDescription));
  if (!body.replace(/<[^>]+>/g, "").trim()) return null;
  const title = str(j.title).replace(/[<>&]/g, " ");
  const posted = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(str(j.lastUpdated).trim());
  return {
    html: `<h1>${title}</h1><p>${body.replace(/<br\s*\/?>/gi, "</p><p>")}</p>`,
    facts: clean<Facts>({ posted: posted ? `${posted[3]}-${posted[2].padStart(2, "0")}-${posted[1].padStart(2, "0")}` : undefined }),
  };
}

// Sites whose job's page draws the job in the browser, or keeps its words hidden until a click, from one list of
// all their open jobs, the one the portals check reads (boards.ts): the job is read from that list, and a job the
// list no longer has is closed.
// - Elbit (elbitsystemscareer.com/job?jid=<n>, ELBIT_FILE): its title, words, requirements and skills (escaped for
//   HTML) and its first day.
// - Bezeq (bezeq.co.il/career/jobs/form/?jobs=<n>, BEZEQ_JOBS): its title, area, words (HTML or text), first day and
//   last day to apply ("05/12/2026").
export type Listed = { file: string; name: string; read: (body: string) => Found | "closed" | null };
export function listedJob(url: string): Listed | null {
  const elbit = /^https?:\/\/(?:www\.)?elbitsystemscareer\.com\/job\?jid=(\d{1,9})(?:[&#]|$)/.exec(url);
  if (elbit) return { file: ELBIT_FILE, name: "Elbit's list", read: (body) => elbitPosting(body, Number(elbit[1])) };
  const bezeq = /^https?:\/\/(?:www\.)?bezeq\.co\.il\/career\/jobs\/form\/\?jobs=(\d{1,9})(?:[&#]|$)/.exec(url);
  if (bezeq) return { file: BEZEQ_JOBS, name: "Bezeq's list", read: (body) => bezeqPosting(body, Number(bezeq[1])) };
  const gov = /^https:\/\/merkava\.mrp\.gov\.il\/giusp\/index\.html\?position=(\d{1,12})(?:[&#]|$)/.exec(url);
  if (gov) return { file: GOV_FEED, name: "the civil service's list", read: (body) => govPosting(body, gov[1]) };
  const mod = /^https:\/\/jobs\.mod\.gov\.il\/\?tender=(\d{1,9})(?:[&#]|$)/.exec(url);
  if (mod) return { file: MOD_JOBS, name: "the Ministry of Defense's list", read: (body) => modPosting(body, Number(mod[1])) };
  return null;
}
// HOT's jobs (hot.net.il/heb/careersearch/?pip-job=JB-<n>, boards.ts HOT_JOBS) come from a service that answers only a
// POST, which the posting reader sends (ranker.ts): the job's title, place and its words (brief, detailed, what it asks).
export const hotJob = (url: string) => /^https:\/\/www\.hot\.net\.il\/heb\/careersearch\/\?pip-job=(JB-\d{1,6})$/.exec(url)?.[1] ?? null;
export function hotPosting(answer: string, id: string): Found | "closed" | null {
  let jobs: any[];
  try { jobs = hotVacancies(answer); } catch { return null; }
  if (!jobs.length) return null;
  const v = jobs.find((x) => str(x?.vacancyName) === id);
  if (!v) return "closed";
  const words = [v.briefDescription, v.detailedDescription, v.jobRequirements].map((s) => str(s).trim()).filter(Boolean);
  if (!words.length) return null;
  const esc = (s: unknown) => str(s).replace(/[<>&]/g, " ");
  return { html: `<h1>${esc(v.jobTitle)}</h1><p>${esc(v.location)}</p>${words.map((w) => `<div>${w}</div>`).join("")}`, facts: {} };
}
// - The Ministry of Defense (jobs.mod.gov.il/?tender=<Id>, MOD_JOBS): the tender's title, place, summary (its lines
//   joined by "|"), the education and experience it asks for, its first day and its last.
export function modPosting(json: string, id: number): Found | "closed" | null {
  const jobs = listOf(json, (o) => o?.Data);
  if (!jobs) return null;
  const t = jobs.find((x) => x?.Id === id);
  if (!t) return "closed";
  const job = t.BankJob?.HrJob ?? {};
  const esc = (v: unknown) => str(v).replace(/[<>&]/g, " ");
  const lines = (v: unknown) => esc(v).split(/\||\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => `<p>${l}</p>`).join("");
  const words = [job.GeneralSummary, job.Education, job.Experience].map(lines).filter(Boolean);
  if (!words.length) return null;
  return {
    html: `<h1>${esc(t.BankJob?.JobName ?? job.JobName)}</h1><p>${esc(job.JobAreaDescription)}</p>${words.join("")}`,
    facts: clean<Facts>({ posted: day(t.TenderPublish?.StartDate), deadline: day(t.NomineesApplyingDate) }),
  };
}
// - The civil service (merkava.mrp.gov.il/giusp/index.html?position=<RequestId>, GOV_FEED): the tender's title, place,
//   words (its description, requirements and remarks, broken at <br>), first day and last day to apply.
export function govPosting(json: string, id: string): Found | "closed" | null {
  const jobs = listOf(json, (o) => o?.d?.results);
  if (!jobs) return null;
  const j = jobs.find((x) => str(x?.RequestId) === id);
  if (!j) return "closed";
  const esc = (v: unknown) => str(v).replace(/[<>&]/g, " ");
  const words = [j.JobDes, j.JobRequirements, j.JobRemarks].map((v) => str(v).trim()).filter(Boolean);
  if (!words.length) return null;
  return {
    html: `<h1>${esc(j.TenderName || j.JobName)}</h1><p>${esc(j.OfficeName)}, ${esc(j.LocationName || j.Area)}</p>${words.map((w) => `<div>${w}</div>`).join("")}`,
    facts: clean<Facts>({ posted: odataDay(j.TenderPublicationDate) || undefined, deadline: odataDay(j.LastSubmittingDate) || undefined }),
  };
}
const listOf = (json: string, at: (o: any) => unknown) => {
  let parsed: any;
  try { parsed = at(JSON.parse(json)); } catch { return null; }
  return Array.isArray(parsed) && parsed.length ? parsed : null;
};
const ddmmyyyy = (v: unknown) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(str(v).trim());
  return m && m[3] !== "1900" ? `${m[3]}-${m[2]}-${m[1]}` : undefined;
};
export function elbitPosting(json: string, id: number): Found | "closed" | null {
  const jobs = listOf(json, (o) => o);
  if (!jobs) return null;
  const j = jobs.find((x) => x?.jobId === id);
  if (!j) return "closed";
  const parts = [j.description, j.requirements, j.skills].map((s) => decode(str(s))).filter((s) => s.replace(/<[^>]+>/g, "").trim());
  if (!parts.length) return null;
  const title = str(j.jobTitle).replace(/[<>&]/g, " ");
  return { html: `<h1>${title}</h1>${parts.map((p) => `<div>${p}</div>`).join("")}`, facts: clean<Facts>({ posted: day(j.openDate) }) };
}
export function bezeqPosting(json: string, id: number): Found | "closed" | null {
  const jobs = listOf(json, (o) => o?.data);
  if (!jobs) return null;
  const j = jobs.find((x) => x?.order_id === id);
  if (!j) return "closed";
  const esc = (v: unknown) => str(v).replace(/[<>&]/g, " ");
  const words = j.is_html_notes === 1 && str(j.notes).trim() ? str(j.notes) : `<p>${esc(j.notes_text).replace(/\n+/g, "</p><p>")}</p>`;
  if (!words.replace(/<[^>]+>/g, "").trim()) return null;
  return {
    html: `<h1>${esc(j.tat_profession_name || j.description)}</h1><p>${esc(j.work_area || j.living_area1)}</p>${words}`,
    facts: clean<Facts>({ posted: day(j.orderDate), deadline: ddmmyyyy(j.deadline_date) }),
  };
}

// A job from a list written out in full (boards.ts textBlocks): its own block of the list's page, found by its id. A
// list that still reads but no longer has it has closed it; a page where the list's pattern finds nothing says
// nothing about the job.
export function textPosting(html: string, job: { list: TextList; id: string }): Found | "closed" | null {
  const blocks = textBlocks(html, job.list);
  if (!blocks.length) return null;
  const block = blocks.find((b) => b.id === job.id);
  return block ? { html: block.html, facts: {} } : "closed";
}

// A page's posting from its own data, where it keeps one: the site's own reader first, then the copy for Google. A
// site whose page says plainly that the job is gone (AllJobs', Nisha's) says "closed".
export function pageData(html: string, url: string): Found | "closed" | null {
  let host = "";
  try { host = new URL(url).hostname.toLowerCase(); } catch { /* none */ }
  if (/(^|\.)comeet\.(com|co)$/.test(host)) return comeetPosting(html) ?? jsonLdPosting(html);
  if (host === "jobs.apple.com") return applePosting(html) ?? jsonLdPosting(html);
  if (host === "t.me") return telegramPosting(html);
  if (/(^|\.)gotfriends\.co\.il$/.test(host)) return gotfriendsPosting(html) ?? jsonLdPosting(html);
  if (/(^|\.)dialog\.co\.il$/.test(host)) return dialogPosting(html) ?? jsonLdPosting(html);
  if (/(^|\.)matrix\.co\.il$/.test(host)) return matrixPosting(html) ?? jsonLdPosting(html);
  if (/(^|\.)alljobs\.co\.il$/.test(host)) return alljobsPosting(html, url) ?? jsonLdPosting(html);
  if (/(^|\.)nisha\.co\.il$/.test(host)) return nishaPosting(html) ?? jsonLdPosting(html);
  if (/(^|\.)shapir\.co\.il$/.test(host)) return shapirPosting(html, url) ?? jsonLdPosting(html);
  return jsonLdPosting(html);
}

// A portal's detail command, as linkedin-search's and freehire-search's print it (--format plain): the title, the
// company and place, the site's facts a line each, the description, and the link. The title and the link go, as the
// page shows its own; the facts stay in the text too, for the ranking to read.
const FACT_LINE = /^(Posted|Seniority|Category|Employment|Salary|Skills|Function|Industries|Status): (.*)$/;
export function portalPlain(out: string): { text: string; facts: Facts; closed: boolean } {
  const lines = out.replace(/\r\n/g, "\n").split("\n");
  while (lines.length && (/^(URL|slug): /.test(lines[lines.length - 1]) || !lines[lines.length - 1].trim())) lines.pop();
  const facts: Facts = {};
  let closed = false;
  const kept: string[] = [];
  lines.forEach((line, i) => {
    if (i < 2) return;
    const fact = FACT_LINE.exec(line);
    if (!fact || kept.some((l) => !FACT_LINE.test(l))) { kept.push(line); return; }
    const [, name, value] = fact;
    if (name === "Status") { closed = /closed|expired/i.test(value); return; }
    if (name === "Seniority") facts.level = levelOf(value);
    if (name === "Employment") facts.employment = employmentOf(value);
    if (name === "Posted") facts.posted = day(value);
    if (name === "Salary") facts.salary = { text: value.slice(0, 80) };
    kept.push(line);
  });
  return { text: kept.join("\n").trim(), facts: clean(facts), closed };
}
