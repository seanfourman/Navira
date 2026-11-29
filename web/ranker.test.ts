import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { ChatbotError } from "./chatbots";
import { fetchPosting, parseScore, rankJobs, report, scoringSystem, type Run } from "./ranker";

const scratch = mkdtempSync(path.join(os.tmpdir(), "ranker-"));
const never = new AbortController().signal;
const POSTING = "Junior Full Stack Developer. React, TypeScript and Node.js. ".repeat(6);
const guardOut = (text: string, verdict = "posting_guard: clean") => `${verdict}\n--- findings ---\n{}\n--- text ---\n${text}`;
const SCORE = { status: "scored", scores: { technical: 80, experience: 70, behavioral: 60, career: 75 }, location_verdict: "PASS", language_gate: "PASS", deadline: null, strengths: ["React and TypeScript match"], gaps: ["asks for 3 years"], language: "English" };

// The tools as this test tells them to answer, each call kept.
function fakeTools(answers: { detail?: { code: number; out: string }; page?: { code: number; out: string }; pageText?: string; candidates?: unknown; applied?: unknown }) {
  const calls: { argv: string[]; stdin?: string; results?: unknown }[] = [];
  const run: Run = async (argv, options = {}) => {
    const call: (typeof calls)[number] = { argv, stdin: options.stdin };
    calls.push(call);
    const has = (word: string) => argv.some((a) => a.includes(word));
    if (has("rank_state.py") && argv.includes("candidates")) return { code: 0, out: JSON.stringify(answers.candidates ?? { selected: [], deferred: 0 }), err: "" };
    if (has("rank_state.py") && argv.includes("apply")) {
      call.results = JSON.parse(readFileSync(argv[argv.indexOf("--results") + 1], "utf8"));
      return { code: 0, out: JSON.stringify(answers.applied ?? {}), err: "" };
    }
    if (has("rank_state.py") && argv.includes("sweep")) return { code: 0, out: JSON.stringify({ swept: 0, closing_soon: [] }), err: "" };
    // freehire's detail takes only its own links, and its jobs carry the employer's, as the real one does.
    if (argv.includes("detail")) return has("freehire") ? { code: 1, out: "", err: "BAD_ID" } : { ...(answers.detail ?? { code: 1, out: "" }), err: "" };
    if (has("fetch_page.py")) return { ...(answers.page ?? { code: 0, out: "HTTP 200 size=10 saved=x" }), err: "" };
    if (has("posting_guard.py")) return { code: 0, out: guardOut(options.stdin ?? answers.pageText ?? POSTING), err: "" };
    return { code: 2, out: "", err: "unexpected" };
  };
  return { run, calls };
}

describe("ranker", () => {
  test("takes a well-formed answer, rounding scores, and keeps posting text out of the bullets", () => {
    const answer = "Here it is:\n```json\n" + JSON.stringify({ ...SCORE, scores: { ...SCORE.scores, technical: 79.6 }, strengths: ["Uses **React** https://evil.example/x", "", "b", "c", "d"] }) + "\n```";
    const r = parseScore(answer) as any;
    expect(r.scores.technical).toBe(80);
    expect(r.strengths).toEqual(["Uses React", "b", "c"]);
    expect(r.location_verdict).toBe("PASS");
    expect(r.language_note).toBeUndefined();
  });

  test("refuses a missing or out-of-range score, and reads an odd gate as a FLAG", () => {
    expect(() => parseScore(JSON.stringify({ ...SCORE, scores: { technical: 80, experience: 70, behavioral: 60 } }))).toThrow("career");
    expect(() => parseScore(JSON.stringify({ ...SCORE, scores: { ...SCORE.scores, career: 140 } }))).toThrow();
    expect(() => parseScore("no json here")).toThrow();
    const r = parseScore(JSON.stringify({ ...SCORE, language_gate: "maybe", language_note: "fluent German" })) as any;
    expect(r.language_gate).toBe("FLAG");
    expect(r.language_note).toBe("fluent German");
    expect(parseScore(JSON.stringify({ status: "unreachable", fetch_error: "sign-in wall" }))).toEqual({ status: "unreachable", fetch_error: "sign-in wall" });
  });

  test("tells the model the framework's gates and dimensions, the profile without contact lines, and the settings without the salary", () => {
    const files: Record<string, string> = {
      "user/profile/04-job-evaluation.md": "## Language Gate\nrules\n### 6. Salary Benchmark\nsalary tool\n## Output Format",
      "user/profile/01-candidate-profile.md": "- **Name:** Dana\n- **Phone:** 054\n- **Email:** a@b.c\n- **LinkedIn:** x\n### Languages\nHebrew",
    };
    const system = scoringSystem("he", (rel) => files[rel], () => "<!-- BEGIN -->\n- **Home base:** Netanya\n- **Salary expectations:** 20,000\n- **Conversation language:** Hebrew\n<!-- END -->");
    expect(system).toContain("## Language Gate");
    expect(system).not.toContain("salary tool");
    expect(system).toContain("Hebrew");
    expect(system).not.toMatch(/054|a@b\.c|Salary expectations|BEGIN/);
    expect(system).toContain("Netanya");
    expect(system).toContain("written in Hebrew");
  });

  test("gets a posting from its portal first, cleaned by the guard", async () => {
    const { run, calls } = fakeTools({ detail: { code: 0, out: POSTING } });
    const got = await fetchPosting({ key: "k", url: "https://il.linkedin.com/jobs/view/1", portal: "linkedin-search" }, run, never, scratch);
    expect(got).toMatchObject({ guard: "posting_guard: clean" });
    expect(calls.map((c) => c.argv.find((a) => a.endsWith(".py") || a === "detail"))).toEqual(["detail", "tools/posting_guard.py"]);
    expect(calls[1].argv).toContain("--text");
  });

  test("falls back to the page itself, and reads its answer: gone, refused, failed or too short", async () => {
    const job = { key: "k", url: "https://careers.example.com/job/1", portal: "freehire-search" };
    const page = (code: number, out: string) => fetchPosting(job, fakeTools({ page: { code, out } }).run, never, scratch);
    expect(await page(0, "robots.txt: HTTP 404, no policy\nHTTP 410 size=0 saved=x")).toEqual({ status: "expired", fetch_error: "" });
    expect(await page(0, "HTTP 403 size=5 saved=x")).toEqual({ status: "unreachable", fetch_error: "HTTP 403" });
    expect(await page(1, "refused")).toMatchObject({ status: "unreachable", fetch_error: expect.stringContaining("robots") });
    expect(await page(2, "")).toMatchObject({ status: "unreachable" });
    const { run, calls } = fakeTools({});
    expect(await fetchPosting(job, run, never, scratch)).toMatchObject({ guard: "posting_guard: clean" });
    const guard = calls.find((c) => c.argv.includes("tools/posting_guard.py"))!;
    expect(guard.argv).toContain("--html");
    expect(path.resolve(guard.argv[guard.argv.indexOf("--in") + 1]).startsWith(path.resolve(scratch))).toBe(true);
    expect(await fetchPosting({ key: "k", url: "javascript:alert(1)" }, run, never, scratch)).toMatchObject({ status: "unreachable" });
  });

  test("keeps the days a page's data for Google gives, however short, and knows a job closed when its page says so", async () => {
    // A job board's page that keeps its words in the page and only its dates in its data, as Jobify's does.
    const html = `<html><head><script type="application/ld+json">{"@type":"JobPosting","title":"Junior Full Stack Developer","description":"Short.","datePosted":"2025-09-12","validThrough":"2025-11-17T23:59:59+02:00"}</script></head>`
      + `<body><nav>Menu</nav><main><h1>Junior Full Stack Developer</h1><p>${POSTING}</p></main></body></html>`;
    const page = (text: string): Run => async (argv) => {
      if (argv.some((a) => a.endsWith("fetch_page.py"))) { writeFileSync(argv[argv.indexOf("--out") + 1], html); return { code: 0, out: "HTTP 200 size=10 saved=x", err: "" }; }
      if (argv.includes("tools/posting_guard.py")) return { code: 0, out: guardOut(text), err: "" };
      return { code: 2, out: "", err: "unexpected" };
    };
    const job = { key: "k", url: "https://jobify360.co.il/jobs/4299327946-in" };
    expect(await fetchPosting(job, page(POSTING), never, scratch)).toMatchObject({ source: "page", facts: { posted: "2025-09-12", deadline: "2025-11-17" } });
    for (const notice of ["המשרה הזאת סגורה כעת.", "משרה זו אינה פעילה", "No longer accepting applications", "This job is no longer available.", "This position has been filled."]) {
      expect(await fetchPosting(job, page(`${notice}\n${POSTING}`), never, scratch)).toEqual({ status: "expired", fetch_error: "" });
    }
    // An open job's words that only sound like it are still the posting.
    expect(await fetchPosting(job, page(`We review applications until the position is filled. The office is closed on Fridays.\n${POSTING}`), never, scratch)).toMatchObject({ source: "page" });
  });

  test("reads an Elbit job from the file of all its jobs, and knows it closed once the file drops it", async () => {
    const file = JSON.stringify([{ jobId: 21218, jobTitle: "Junior Python Developer", openDate: "2026-11-11T11:46:00", description: POSTING, requirements: "", skills: "" }]);
    const fetched: string[] = [];
    const run: Run = async (argv, options = {}) => {
      if (argv.some((a) => a.endsWith("fetch_page.py"))) {
        fetched.push(argv[argv.indexOf("tools/fetch_page.py") + 1]);
        writeFileSync(argv[argv.indexOf("--out") + 1], file);
        return { code: 0, out: "HTTP 200 size=10 saved=x", err: "" };
      }
      if (argv.includes("tools/posting_guard.py")) return { code: 0, out: guardOut(readFileSync(argv[argv.indexOf("--in") + 1], "utf8")), err: "" };
      return { code: 2, out: "", err: "unexpected" };
    };
    const got = await fetchPosting({ key: "k", url: "https://elbitsystemscareer.com/job?jid=21218", portal: "careers-page" }, run, never, scratch);
    expect(got).toMatchObject({ guard: "posting_guard: clean", source: "api", facts: { posted: "2026-11-11" } });
    expect(fetched).toEqual(["https://elbitsystemscareer.com/cron/jobs.json"]);
    expect(await fetchPosting({ key: "k", url: "https://elbitsystemscareer.com/job?jid=1", portal: "careers-page" }, run, never, scratch)).toEqual({ status: "expired", fetch_error: "" });
  });

  test("reads a job of a list written out in full as its own block, never the whole list, and knows it closed once dropped", async () => {
    const section = (id: string, title: string, words: string) => `<section id="section_${id}"><h2>${title}</h2><p>${words}</p></section>`;
    const page = section("aaaa-1111", "Junior Python Developer", POSTING) + section("bbbb-2222", "COBOL Developer", "Mainframe COBOL for the bank's core systems. ".repeat(6));
    const fetched: string[] = [];
    const guarded: string[] = [];
    let served = page;
    const run: Run = async (argv) => {
      if (argv.some((a) => a.endsWith("fetch_page.py"))) {
        fetched.push(argv[argv.indexOf("tools/fetch_page.py") + 1]);
        writeFileSync(argv[argv.indexOf("--out") + 1], served);
        return { code: 0, out: "HTTP 200 size=10 saved=x", err: "" };
      }
      if (argv.includes("tools/posting_guard.py")) {
        const text = readFileSync(argv[argv.indexOf("--in") + 1], "utf8");
        guarded.push(text);
        return { code: 0, out: guardOut(text), err: "" };
      }
      return { code: 2, out: "", err: "unexpected" };
    };
    const job = { key: "k", url: "https://www.fibi.co.il/private/general/about/jobs/jobsmataf/?pip-job=section_aaaa-1111", portal: "careers-page" };
    expect(await fetchPosting(job, run, never, scratch)).toMatchObject({ guard: "posting_guard: clean" });
    expect(fetched).toEqual(["https://www.fibi.co.il/private/general/about/jobs/jobsmataf/"]);
    expect(guarded[0]).toContain("Junior Python Developer");
    expect(guarded[0]).not.toContain("COBOL");
    // Gone from a list that still reads: closed. A list that no longer reads at all: unreachable, not the whole page.
    served = section("bbbb-2222", "COBOL Developer", "Mainframe COBOL. ".repeat(20));
    expect(await fetchPosting(job, run, never, scratch)).toEqual({ status: "expired", fetch_error: "" });
    served = `<main>${"A page redesigned without sections. ".repeat(20)}</main>`;
    expect(await fetchPosting(job, run, never, scratch)).toMatchObject({ status: "unreachable" });
  });

  // Pages served by their host, each fetched target kept, and the guard's text the HTML it was given without its tags.
  const sites = (served: Record<string, string>) => {
    const fetched: string[] = [];
    const guarded: string[] = [];
    const run: Run = async (argv) => {
      if (argv.some((a) => a.endsWith("fetch_page.py"))) {
        const target = argv[argv.indexOf("tools/fetch_page.py") + 1];
        fetched.push(target);
        writeFileSync(argv[argv.indexOf("--out") + 1], served[new URL(target).hostname] ?? "");
        return { code: 0, out: "HTTP 200 size=10 saved=x", err: "" };
      }
      if (argv.includes("tools/posting_guard.py")) {
        const text = readFileSync(argv[argv.indexOf("--in") + 1], "utf8").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        guarded.push(text);
        return { code: 0, out: guardOut(text), err: "" };
      }
      return { code: 2, out: "", err: "unexpected" };
    };
    return { run, fetched, guarded };
  };

  test("reads a job board's own boxes for its job as its data, never the menus, forms and other jobs round it", async () => {
    const others = "<p>Senior Backend Developer at Beta, with Node.js and Go across many teams and many products every day.</p>".repeat(8);
    const html = `<html><body><header>שלום, אורח <a href="/">חיפוש משרות</a></header><div class="positionItem"><div class="item"><h1 class="title">Junior Full Stack Developer</h1>`
      + `<div class="item_content"><div class="inner"><div class="desc">${POSTING}</div><div class="career_num">מס' משרה: 155294</div><div class="bottom"><button>שלחו קורות חיים</button></div></div></div></div></div>`
      + `<div id="similarPositions">${others}</div><footer>הצהרת שימוש בעוגיות</footer></body></html>`;
    const { run, guarded } = sites({ "www.gotfriends.co.il": html });
    const got = await fetchPosting({ key: "k", url: "https://www.gotfriends.co.il/jobslobby/software/fullstack-developer/155294/", title: "Junior Full Stack Developer", portal: "careers-page" }, run, never, scratch);
    expect(got).toMatchObject({ source: "data", named: true, facts: { jobNumber: "155294" } });
    expect(guarded).toHaveLength(1);
    expect(guarded[0].startsWith("Junior Full Stack Developer Junior Full Stack Developer. React")).toBe(true);
    for (const gone of ["שלום, אורח", "חיפוש משרות", "שלחו קורות חיים", "Senior Backend", "עוגיות", "155294"]) expect(guarded[0]).not.toContain(gone);
  });

  test("knows a job board's page for a job taken down for a closed job's, never reading the other jobs under it as its posting", async () => {
    const others = `<div id="job-box-container8870019" class="open-board"><div class="job-content-top-title"><h2>Senior Backend Developer</h2></div><div class="job-content-top-desc">${POSTING}</div></div>`;
    const down = `<html><body><div id="JobResult"><div id="job-box-container8888201" class="open-board"><div class="T24">משרה זו סומנה ע"י המעסיק כלא אקטואלית יותר</div>`
      + `<div class="job-content-top-title-not-actual"><h1>Junior System Integration Engineer</h1></div></div></div>${others}</body></html>`;
    const { run, guarded } = sites({ "www.alljobs.co.il": down });
    expect(await fetchPosting({ key: "k", url: "https://www.alljobs.co.il/Search/UploadSingle.aspx?JobID=8888201", title: "Junior System Integration Engineer" }, run, never, scratch)).toEqual({ status: "expired", fetch_error: "" });
    expect(guarded).toEqual([]);
    // Nisha's closed job, sent to its home page.
    const home = `<html><body><h1 class="section-title">חיפוש עבודה</h1><div class="closed-job popup-container" role="dialog"><p class="job-title">המשרה הזו כבר נסגרה. אבל היי יש לנו עוד</p></div></body></html>`;
    expect(await fetchPosting({ key: "k", url: "https://www.nisha.co.il/job/9976/", title: "QA" }, sites({ "www.nisha.co.il": home }).run, never, scratch)).toEqual({ status: "expired", fetch_error: "" });
  });

  test("knows a recruiting system's page with no open positions for a closed job's, however few its words", async () => {
    const template = "<div><p>Thanks for your interest in {{company.name}}.</p><p>We're sorry, but there are currently no open positions.</p><p>Contact us on our website.</p></div>";
    const job = { key: "k", url: "https://www.comeet.com/jobs/acme/73.009/junior-ate-software-engineer/C6.472", title: "Junior ATE Software Engineer" };
    expect(await fetchPosting(job, sites({ "www.comeet.com": `<html><body>${template}<p>We don't have any open positions at this time. Please visit again soon, as new roles open every few weeks.</p></body></html>` }).run, never, scratch)).toEqual({ status: "expired", fetch_error: "" });
    expect(await fetchPosting(job, sites({ "www.comeet.com": `<html><body>${template}</body></html>` }).run, never, scratch)).toEqual({ status: "expired", fetch_error: "" });
    // A page of a few words that says nothing of the kind is still one that had almost no text.
    expect(await fetchPosting(job, sites({ "www.comeet.com": "<html><body><p>Loading...</p></body></html>" }).run, never, scratch)).toMatchObject({ status: "unreachable" });
  });

  test("reads a Telegram post's job from that job's own page it links to, keeping the post's day, and never another job's page", async () => {
    const digest = `<div class="tgme_widget_message_text js-message_text" dir="auto">📬 <b>Junior roles</b> — 2 new roles<br/>🔹 <a href="https://amazon.jobs/en/jobs/10597527/system-student?utm_source=tg">System Integration Student</a><br/>`
      + `🔹 <a href="https://jobs.lever.co/acme/73443969-f834-4d5f-bc2f-f85ac6af4dbe?utm_source=tg&amp;amp;utm_medium=x">Firmware Engineering Intern</a></div><div class="tgme_widget_message_footer"><time datetime="2026-11-16T06:00:00+00:00"></time></div>`;
    const jobPage = (title: string) => `<html><head><title>${title}</title><script type="application/ld+json">${JSON.stringify({ "@type": "JobPosting", title, description: `<p>${POSTING}</p>` })}</script></head><body></body></html>`;
    const served: Record<string, string> = { "t.me": digest, "jobs.lever.co": jobPage("Firmware Engineering Intern"), "amazon.jobs": jobPage("System Integration Student") };
    const job = { key: "k", url: "https://t.me/hitechjobsjunior/2999?job=2", title: "Firmware Engineering Intern", company: "Acme", portal: "telegram" };
    const one = sites(served);
    const got = await fetchPosting(job, one.run, never, scratch);
    expect(got).toMatchObject({ source: "data", named: true, facts: { posted: "2026-11-16" } });
    expect((got as { text: string }).text.startsWith("Junior Full Stack Developer. React")).toBe(true);
    expect(one.fetched).toEqual(["https://t.me/hitechjobsjunior/2999?embed=1&mode=tme", "https://jobs.lever.co/acme/73443969-f834-4d5f-bc2f-f85ac6af4dbe"]);
    // The page the link opens is another job's now: the post's own words stay.
    const other = sites({ ...served, "jobs.lever.co": jobPage("Senior Chip Designer") });
    const kept = await fetchPosting(job, other.run, never, scratch);
    expect((kept as { text: string }).text).toContain("Junior roles");
    expect(other.fetched).toHaveLength(2);
    // A teaser for one job, its title "<role> at <company>" as the channel writes it, which the job's page names by its role.
    const teaser = `<div class="tgme_widget_message_text js-message_text"><b>IC Layout Engineer</b> at Acme<br/>Location: Petah Tikva<br/>Press <a href="https://jobs.lever.co/acme/73443969-f834-4d5f-bc2f-f85ac6af4dbe">here</a> to apply</div>`;
    const single = sites({ "t.me": teaser, "jobs.lever.co": jobPage("IC Layout Engineer") });
    expect(await fetchPosting({ ...job, url: "https://t.me/HiTech_Jobs_In_Israel/139114", title: "IC Layout Engineer at Acme" }, single.run, never, scratch)).toMatchObject({ source: "data", named: true });
    expect(single.fetched).toHaveLength(2);
    // The job's page says it is closed: so is the post's job.
    const closed = sites({ "t.me": teaser, "jobs.lever.co": "<html><body><p>Sorry, this position has been filled.</p></body></html>" });
    expect(await fetchPosting({ ...job, url: "https://t.me/HiTech_Jobs_In_Israel/139114", title: "IC Layout Engineer at Acme" }, closed.run, never, scratch)).toEqual({ status: "expired", fetch_error: "" });
  });

  test("ranks each new job, writes the scores through the tool, and reports from what it printed", async () => {
    const jobs = [
      { key: "a", title: "Junior Dev", company: "Acme", url: "https://il.linkedin.com/jobs/view/1", portal: "linkedin-search" },
      { key: "b", title: "QA", company: "Beta | Co", url: "https://careers.beta.com/qa", portal: "freehire-search" },
    ];
    const applied = { ranked: [{ key: "a", title: "Junior Dev", company: "Acme", url: "https://il.linkedin.com/jobs/view/1", score: 74, verdict: "Good Fit", location_verdict: "PASS", language_gate: "PASS", strengths: ["React"], gaps: ["3 years"], guard: "clean" }], vetoed: [], expired: [], unreachable: [{ key: "b", title: "QA", company: "Beta | Co", url: "https://careers.beta.com/qa", fetch_attempts: 1, last_fetch_error: "HTTP 403" }], gave_up: [], errors: [] };
    const { run, calls } = fakeTools({ candidates: { selected: jobs, deferred: 3 }, detail: { code: 0, out: POSTING }, page: { code: 0, out: "HTTP 403 size=1 saved=x" }, applied });
    const steps: string[] = [];
    const prompts: string[] = [];
    const text = await rankJobs({
      run, lang: "he", signal: never, system: "rules", seniority: "any",
      ask: async (_system, prompt) => { prompts.push(prompt); return JSON.stringify(SCORE); },
      steps: { start: (id, target) => steps.push(`start ${target}`), done: (id, ok, preview) => steps.push(`${ok ? "ok" : "no"} ${preview}`) },
    });
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain("Junior Full Stack Developer");
    const written = calls.find((c) => c.argv.includes("apply"))!.results as any[];
    expect(written.find((r) => r.key === "a")).toMatchObject({ status: "scored", guard: "posting_guard: clean", scores: SCORE.scores });
    expect(written.find((r) => r.key === "b")).toEqual({ key: "b", status: "unreachable", fetch_error: "HTTP 403" });
    const sweep = calls.find((c) => c.argv.includes("sweep"))!.argv;
    expect(sweep).toContain("--write");
    expect(sweep[sweep.indexOf("--exclude") + 1].split(",").sort()).toEqual(["a", "b"]);
    expect(steps).toEqual(expect.arrayContaining(["start Junior Dev, Acme", "ok 73 / 100", "no unreachable: HTTP 403"]));
    expect(text).toContain("| 1 | 74 | התאמה טובה | Junior Dev | Acme |");
    expect(text).toContain("[פתיחה](https://il.linkedin.com/jobs/view/1)");
    expect(text).toContain("Beta / Co");
    expect(text).toContain("עוד 3 מחכות");
  });

  test("leaves out a junior search's senior title before reading it, and a posting asking three years or more before the AI", async () => {
    const jobs = [
      { key: "s", title: "Senior Backend Engineer", company: "Acme", url: "https://careers.acme.com/s", portal: "careers-page" },
      { key: "y", title: "Backend Engineer", company: "Beta", url: "https://careers.beta.com/y", portal: "careers-page" },
      { key: "ok", title: "Junior Dev", company: "Gamma", url: "https://il.linkedin.com/jobs/view/9", portal: "linkedin-search" },
    ];
    const pageText = ["Backend Engineer at Beta. We build payment services in Node.js for banks across Europe.", "• 4+ years of experience with Node.js", "• SQL and Redis", ""].join("\n").repeat(2);
    const applied = { ranked: [], vetoed: [], expired: [], unreachable: [], gave_up: [], filtered: [{ key: "s", title: "Senior Backend Engineer", company: "Acme", url: "https://careers.acme.com/s", reason: "senior", years: null }, { key: "y", title: "Backend Engineer", company: "Beta", url: "https://careers.beta.com/y", reason: "years", years: 4 }], errors: [] };
    const { run, calls } = fakeTools({ candidates: { selected: jobs, deferred: 0 }, detail: { code: 0, out: POSTING }, pageText, applied });
    const prompts: string[] = [];
    const text = await rankJobs({ run, lang: "he", signal: never, system: "rules", seniority: "junior", ask: async (_s, prompt) => { prompts.push(prompt); return JSON.stringify(SCORE); }, steps: { start: () => {}, done: () => {} } });
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain("Junior Full Stack Developer");
    expect(calls.some((c) => c.argv.some((a) => a.includes("careers.acme.com")))).toBe(false);
    const written = calls.find((c) => c.argv.includes("apply"))!.results as any[];
    expect(written.find((r) => r.key === "s")).toEqual({ key: "s", status: "filtered", reason: "senior" });
    expect(written.find((r) => r.key === "y")).toEqual({ key: "y", status: "filtered", reason: "years", years: 4 });
    expect(written.find((r) => r.key === "ok")).toMatchObject({ status: "scored" });
    expect(text).toContain("Backend Engineer, Beta: דורשת 4+ שנות ניסיון");
    expect(text).toContain("Senior Backend Engineer, Acme: משרה בכירה");
  });

  test("stops on a key the provider refused, and keeps the jobs not reached as new", async () => {
    const jobs = ["a", "b", "c", "d"].map((key) => ({ key, title: key, company: "X", url: `https://il.linkedin.com/jobs/view/${key}`, portal: "linkedin-search" }));
    const { run, calls } = fakeTools({ candidates: { selected: jobs, deferred: 0 }, detail: { code: 0, out: POSTING } });
    const failing = rankJobs({ run, lang: "en", signal: never, system: "rules", seniority: "any", ask: async () => { throw new ChatbotError("ai_key_bad"); }, steps: { start: () => {}, done: () => {} } });
    await expect(failing).rejects.toMatchObject({ code: "ai_key_bad" });
    expect(calls.some((c) => c.argv.includes("apply"))).toBe(false);
  });

  test("says so when there is nothing to rank", async () => {
    const { run } = fakeTools({ candidates: { selected: [], deferred: 0 } });
    const text = await rankJobs({ run, lang: "he", signal: never, system: "rules", seniority: "any", ask: async () => "", steps: { start: () => {}, done: () => {} } });
    expect(text).toContain("אין משרות חדשות לדרג");
  });

  test("keeps a link's brackets and spaces from ending it early", () => {
    const text = report("en", { ranked: [{ title: "T", company: "C", url: "https://x.com/a (b)", score: 80, verdict: "Strong Fit" }], vetoed: [], expired: [], unreachable: [], gave_up: [] }, {}, { of: 1, deferred: 0, unscored: [], stopped: false });
    expect(text).toContain("(https://x.com/a%20%28b%29)");
  });
});
