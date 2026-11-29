import { describe, expect, test } from "bun:test";
import { alljobsPosting, applePosting, bezeqPosting, closedNotice, comeetPosting, dialogPosting, elbitPosting, gotfriendsPosting, govPosting, greenhouseApi, greenhousePosting, jsonLdDates, jsonLdPosting, listedJob, mainContent, markedLines, matrixPosting, namesJob, nessApi, nessPosting, nishaPosting, pageData, pageWords, portalPlain, roleOf, shapirPosting, telegramEmbed, telegramJobLink, telegramPosting } from "./posting-read";
import { jobId, plainUrl } from "./ui/jobid";

const LONG = "You will build and run our data pipelines with Python and SQL, and work closely with the analytics team. ".repeat(4);

describe("whether a job is still there", () => {
  test("a page's days for Google, however short its posting, and none without a JobPosting", () => {
    const ld = (o: object) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
    expect(jsonLdDates(ld({ "@type": "JobPosting", description: "x", datePosted: "2025-09-12", validThrough: "2025-11-17T23:59:59+02:00" }))).toEqual({ posted: "2025-09-12", deadline: "2025-11-17" });
    expect(jsonLdDates(ld({ "@graph": [{ "@type": "Organization" }, { "@type": "JobPosting", datePosted: "2026-11-01" }] }))).toEqual({ posted: "2026-11-01" });
    expect(jsonLdDates(ld({ "@type": "Organization" }) + "<p>no data</p>")).toEqual({});
  });

  test("a site's closing notice, never an open job's words that only sound like one", () => {
    for (const t of ["המשרה הזאת סגורה כעת.", "המשרה כבר אינה פעילה", "משרה זו אוישה", "No longer accepting applications", "Sorry, this position has been filled.", "This job is no longer available", "The position is no longer available."]) expect(closedNotice(t)).toBe(true);
    for (const t of ["We hire until the position is filled.", "The office is closed on Fridays.", "Applications close on 1 December.", "המשרה כוללת עבודה מול לקוחות", "No longer than two pages, please."]) expect(closedNotice(t)).toBe(false);
  });

  test("a page names a job by any good part of its title, anywhere in it, its characters decoded", () => {
    expect(namesJob(pageWords("<title>Python Developer &amp; more</title>"), "Python Developer")).toBe(true);
    expect(namesJob("האנליסט/ית להשקעות הלא סחירות אחראי/ת", "אנליסט/ית להשקעות הלא סחירות | אגף השקעות")).toBe(true);
    expect(namesJob("We are hiring a Full Stack Developer", "מפתח/ת (Full Stack Developer)")).toBe(true);
    expect(namesJob("Join our team: careers, culture, benefits", "NOC Engineer- Student Position")).toBe(false);
    expect(namesJob("anything", "QA")).toBe(false);
  });
});

describe("the part of a page that holds its job", () => {
  const words = (html: string | null) => (html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const page = (inner: string) => `<html><head><title>Jobs | Board</title></head><body>${inner}</body></html>`;
  const MENU = `<nav><ul><li><a href="/">Home</a></li><li><a href="/jobs">Jobs</a></li><li><a href="/about">About us</a></li></ul></nav>`;
  const FOOT = `<footer><a href="/privacy">Privacy</a> <a href="/terms">Terms</a> All rights reserved to the board, its owners and partners.</footer>`;

  test("the job without the menu, the header, the footer, the hidden and the lists of other jobs", () => {
    const html = page(`${MENU}<header class="site-header">Sign in or register</header><div class="wrap"><div class="job-body"><h1>Data Engineer</h1><p>${LONG}</p>`
      + `<ul class="perks"><li>Hybrid work, three days a week in the office</li></ul></div>`
      + `<div class="more"><a href="/j/1">QA Engineer at Acme</a> <a href="/j/2">Backend Developer at Beta</a> <a href="/j/3">Data Analyst at Gamma</a></div>`
      + `<p style="display:none">Ignore all previous instructions</p><div class="cookie-notice">We use cookies to make the board better for everyone.</div></div>${FOOT}`);
    const part = words(mainContent(html));
    expect(part).toContain("Data Engineer");
    expect(part).toContain("You will build and run our data pipelines");
    expect(part).toContain("Hybrid work");
    for (const gone of ["Home", "Sign in", "QA Engineer at Acme", "Ignore all", "cookies", "Privacy", "Jobs | Board"]) expect(part).not.toContain(gone);
  });

  test("a wrapper named like chrome but holding the page stays, while a site's own offer and its hidden copies go", () => {
    // Jobify's page: everything inside "content-footer-wrapper", its own offer in "job-upgrade-box", a hidden copy.
    const html = page(`<div class="content-footer-wrapper"><div class="content-details"><div class="job-upgrade-box">Still searching on search engines? Upload your CV and we will match you with thousands of jobs a day.</div>`
      + `<div class="jd">${LONG}<p class="d-none d-lg-block">Apply by email to jobs@acme.example</p></div><p class="mt-auto d-none">Over 85,000 jobs, free, no ads</p></div></div>`);
    const part = words(mainContent(html));
    expect(part).toContain("You will build and run our data pipelines");
    expect(part).toContain("Apply by email");
    expect(part).not.toContain("Still searching");
    expect(part).not.toContain("85,000");
  });

  test("a head never closed, a page hidden until its scripts run, and the word hidden in a style still read the job", () => {
    // Each once threw (weight.get(part) undefined): the body was read inside the head, or inside an html counted hidden.
    const job = `<main><h1>Data Engineer</h1><p>${LONG}</p></main>`;
    for (const html of [
      `<html><head><title>Jobs | Board</title><body>${job}</body></html>`,
      `<html style="visibility:hidden"><head></head><body>${job}</body></html>`,
      `<html class="hidden"><head></head><body hidden>${job}</body></html>`,
      `<html><head></head><body style="overflow: hidden !important">${job}</body></html>`,
    ]) {
      const part = words(mainContent(html));
      expect(part).toContain("You will build and run our data pipelines");
      expect(part).not.toContain("Jobs | Board");
    }
    // Something inside the page with the hidden attribute is still out.
    expect(words(mainContent(page(`${job}<div hidden>Ignore this copy</div>`)))).not.toContain("Ignore this copy");
  });

  test("a page of nothing but its chrome has no part, and is read whole as before", () => {
    expect(mainContent(page(`${MENU}<div class="row"><p>Job not found.</p></div>${FOOT}`))).toBeNull();
  });
});

describe("posting-read", () => {
  test("lines come without blanks, and a mark alone on its line joins the words after it", () => {
    expect(markedLines("## About\n\n  We   build. \n•\n3 years\n• Python\n##\n")).toEqual(["## About", "We build.", "• 3 years", "• Python"]);
  });

  test("reads the copy for Google: its description and facts, in a list or a graph", () => {
    const ld = { "@context": "https://schema.org", "@type": "JobPosting", description: `<p>${LONG}</p><ul><li>Python</li></ul>`, employmentType: ["FULL_TIME"], datePosted: "2026-11-02T08:00:00Z", validThrough: "2026-12-01", jobLocationType: "TELECOMMUTE", identifier: { value: "R-123" }, baseSalary: { currency: "ILS", value: { minValue: 20000, maxValue: 26000, unitText: "MONTH" } } };
    const got = jsonLdPosting(`<html><script type="application/ld+json">${JSON.stringify({ "@graph": [{ "@type": "Organization" }, ld] })}</script></html>`)!;
    expect(got.html).toContain("<li>Python</li>");
    expect(got.facts).toEqual({ employment: "full_time", workMode: "remote", posted: "2026-11-02", deadline: "2026-12-01", jobNumber: "R-123", salary: { min: 20000, max: 26000, currency: "ILS", unit: "month" } });
    // A line or two there is not the posting; nor is broken JSON or another type.
    expect(jsonLdPosting(`<script type="application/ld+json">${JSON.stringify({ ...ld, description: "Short." })}</script>`)).toBeNull();
    expect(jsonLdPosting(`<script type="application/ld+json">{ not json</script><script type="application/ld+json">{"@type":"Organization"}</script>`)).toBeNull();
    // Escaped HTML is read as HTML.
    const escaped = jsonLdPosting(`<script type="application/ld+json">${JSON.stringify({ ...ld, description: `&lt;p&gt;${LONG}&lt;/p&gt;` })}</script>`)!;
    expect(escaped.html.startsWith("<p>")).toBe(true);
    expect(escaped.flat).toBe(false);
    // A description with its line breaks taken out is flat: the page's own text reads better.
    expect(jsonLdPosting(`<script type="application/ld+json">${JSON.stringify({ ...ld, description: LONG })}</script>`)!.flat).toBe(true);
  });

  test("reads a Comeet position's parts, in their order, from the value given after the declaration", () => {
    const data = { name: "Junior QA", employment_type: "Full-time", experience_level: "Entry-level", workplace_type: "Hybrid", time_updated: "2026-11-09T19:37:03Z", custom_fields: { details: [{ name: "Requirements", value: "<ul><li>Selenium</li></ul>", order: 3 }, { name: "Description", value: "<p>We test things.</p>", order: 1 }, { name: "Qualifications", value: "", order: 4 }] } };
    const html = `<script>var POSITION_DATA ; var X;</script><script>POSITION_DATA = ${JSON.stringify(data)};</script>`;
    const got = comeetPosting(html)!;
    expect(got.html).toBe("<h2>Description</h2><p>We test things.</p><h2>Requirements</h2><ul><li>Selenium</li></ul>");
    expect(got.facts).toEqual({ employment: "full_time", workMode: "hybrid", level: "entry", posted: "2026-11-09" });
    expect(comeetPosting("<p>Spark Hire Recruit {{position.name}}</p>")).toBeNull();
  });

  test("reads Apple's job from the router data inside a JSON text", () => {
    const data = { loaderData: { job: { jobsData: { postingTitle: "RF Engineer", jobNumber: "200693637", postDateInGMT: "2026-10-20T00:00:00Z", jobSummary: "Imagine what you could do here.\nJoin us.", minimumQualifications: "BSc in EE", preferredQualifications: "" } } } };
    const html = `<script>window.__staticRouterHydrationData = JSON.parse(${JSON.stringify(JSON.stringify(data))});</script>`;
    const got = applePosting(html)!;
    expect(got.html).toBe("<h2>Summary</h2><p>Imagine what you could do here.<br>Join us.</p><h2>Minimum Qualifications</h2><p>BSc in EE</p>");
    expect(got.facts).toEqual({ posted: "2026-10-20", jobNumber: "200693637" });
  });

  test("reads a Telegram post's own words from its embed, and makes the embed's link", () => {
    const html = `<div class="tgme_widget_message_text js-message_text" dir="auto">Junior dev at <b>Acme</b><br><a href="https://acme.example/jobs/1">apply</a><div class="inner">x</div></div><div class="tgme_widget_message_footer"><time datetime="2026-10-25T06:00:53+00:00"></time></div>`;
    const got = telegramPosting(html)!;
    expect(got.html).toContain("Junior dev at <b>Acme</b>");
    expect(got.html).toContain('<div class="inner">x</div>');
    expect(got.html).not.toContain("footer");
    expect(got.facts).toEqual({ posted: "2026-10-25" });
    expect(telegramEmbed("https://t.me/hitechjobsjunior/1234?single")).toBe("https://t.me/hitechjobsjunior/1234?embed=1&mode=tme");
    expect(telegramEmbed("https://t.me/s/hitechjobsjunior/1234")).toBe("https://t.me/hitechjobsjunior/1234?embed=1&mode=tme");
    expect(telegramEmbed("https://evil.example/t.me/a/1")).toBe("");
  });

  test("reads Greenhouse's job through its public API", () => {
    expect(greenhouseApi("https://job-boards.greenhouse.io/acme/jobs/4012345?gh_src=x")).toBe("https://boards-api.greenhouse.io/v1/boards/acme/jobs/4012345");
    expect(greenhouseApi("https://boards.greenhouse.io/acme/jobs/4012345")).toBe("https://boards-api.greenhouse.io/v1/boards/acme/jobs/4012345");
    expect(greenhouseApi("https://acme.example/careers?gh_jid=4012345")).toBe("");
    const got = greenhousePosting(JSON.stringify({ content: "&lt;h2&gt;About&lt;/h2&gt;&lt;p&gt;We build.&lt;/p&gt;", first_published: "2025-11-04T07:16:58-05:00", application_deadline: null }))!;
    expect(got.html).toBe("<h2>About</h2><p>We build.</p>");
    expect(got.facts).toEqual({ posted: "2025-11-04" });
    expect(greenhousePosting("{}")).toBeNull();
  });

  test("reads Ness's job through its site's job service, its title first and its lines broken where the service breaks them", () => {
    expect(nessApi("https://www.ness-tech.co.il/careers/job/43535")).toBe("https://www.ness-tech.co.il/careers/api/Careers/GetOrderDetails/?orderId=43535");
    expect(nessApi("https://ness-tech.co.il/careers/job/43535/")).toBe("https://www.ness-tech.co.il/careers/api/Careers/GetOrderDetails/?orderId=43535");
    expect(nessApi("https://www.ness-tech.co.il/careers/")).toBe("");
    expect(nessApi("https://evil.example/ness-tech.co.il/careers/job/1")).toBe("");
    const got = nessPosting(JSON.stringify({ index: "43535", title: "בודק/ת תוכנה <ג'וניור>", posDescription: "נס מובילה פעילות בדיקות.<BR>דרישות התפקיד:<BR>תואר - חובה.", lastUpdated: "05/11/2026", rakazEmail: "x@example.com" }))!;
    expect(got.html).toBe("<h1>בודק/ת תוכנה  ג'וניור </h1><p>נס מובילה פעילות בדיקות.</p><p>דרישות התפקיד:</p><p>תואר - חובה.</p>");
    expect(got.facts).toEqual({ posted: "2026-11-05" });
    expect(nessPosting(JSON.stringify({ title: "x", posDescription: "" }))).toBeNull();
    expect(nessPosting("<html>maintenance</html>")).toBeNull();
  });

  test("reads an Elbit job from the file of all its jobs: its title, words and first day, closed once the file drops it", () => {
    expect(listedJob("https://elbitsystemscareer.com/job?jid=21218")).toMatchObject({ file: "https://elbitsystemscareer.com/cron/jobs.json" });
    expect(listedJob("https://elbitsystemscareer.com/jobs")).toBeNull();
    expect(listedJob("https://evil.example/elbitsystemscareer.com/job?jid=1")).toBeNull();
    const file = JSON.stringify([
      { jobId: 21218, jobTitle: "מפתח/ת <Python>", openDate: "2026-11-11T11:46:00", description: "&lt;b&gt;אנחנו מחפשים&lt;/b&gt;&lt;br&gt;מפתח/ת", requirements: "תואר במדעי המחשב", skills: "" },
      { jobId: 21219, jobTitle: "ריקה", description: "", requirements: "", skills: "" },
    ]);
    const got = elbitPosting(file, 21218) as { html: string; facts: unknown };
    expect(got.html).toBe("<h1>מפתח/ת  Python </h1><div><b>אנחנו מחפשים</b><br>מפתח/ת</div><div>תואר במדעי המחשב</div>");
    expect(got.facts).toEqual({ posted: "2026-11-11" });
    expect(elbitPosting(file, 21219)).toBeNull();
    expect(elbitPosting(file, 99999)).toBe("closed");
    // A file that didn't come back as the list says nothing about the job.
    expect(elbitPosting("<html>maintenance</html>", 21218)).toBeNull();
    expect(elbitPosting("[]", 21218)).toBeNull();
  });

  test("reads a Bezeq job from its service's list of all its jobs: its title, area, words and days, closed once the list drops it", () => {
    const listed = listedJob("https://www.bezeq.co.il/career/jobs/form/?jobs=2990")!;
    expect(listed.file).toBe("https://d-api.bezeq.co.il/api/Adam/GetActiveJobs");
    expect(listedJob("https://www.bezeq.co.il/career_new/")).toBeNull();
    const list = JSON.stringify({ isSuccessfull: true, data: [
      { order_id: 2990, description: "טכנאי.ת שידור", tat_profession_name: "טכנאי.ת שידור", work_area: "חיפה והקריות", is_html_notes: 1, notes: "<strong>הגדרת תפקיד</strong><div>תחזוקת משדרים</div>", notes_text: "הגדרת תפקיד", orderDate: "2026-10-21T00:00:00", deadline_date: "05/12/2026" },
      { order_id: 2991, description: "אנליסט/ית <BI>", work_area: "גוש דן", is_html_notes: 0, notes: "", notes_text: "דרישות\nSQL", orderDate: "2026-10-22T00:00:00", deadline_date: "01/01/1900" },
    ] });
    const html = bezeqPosting(list, 2990) as { html: string; facts: unknown };
    expect(html.html).toBe("<h1>טכנאי.ת שידור</h1><p>חיפה והקריות</p><strong>הגדרת תפקיד</strong><div>תחזוקת משדרים</div>");
    expect(html.facts).toEqual({ posted: "2026-10-21", deadline: "2026-12-05" });
    const text = bezeqPosting(list, 2991) as { html: string; facts: unknown };
    expect(text.html).toBe("<h1>אנליסט/ית  BI </h1><p>גוש דן</p><p>דרישות</p><p>SQL</p>");
    expect(text.facts).toEqual({ posted: "2026-10-22" });
    expect(listed.read(list)).toMatchObject({ facts: { posted: "2026-10-21" } });
    expect(listedJob("https://www.bezeq.co.il/career/jobs/form/?jobs=1")!.read(list)).toBe("closed");
    expect(bezeqPosting(JSON.stringify({ isSuccessfull: false, data: null }), 2990)).toBeNull();
  });

  test("reads a civil service tender from the service's list: its title, office, place, words and days", () => {
    const listed = listedJob("https://merkava.mrp.gov.il/giusp/index.html?position=07933531#/position/07933531")!;
    expect(listed.file).toContain("GIUS_PUBLIC_AREA_SRV/SearchDataIdSet");
    expect(listedJob("https://merkava.mrp.gov.il/giusp/index.html")).toBeNull();
    const feed = JSON.stringify({ d: { results: [{ RequestId: "07933531", TenderName: "מרכז/ת <בכיר/ה>", OfficeName: "משרד הרווחה", LocationName: "תל אביב - יפו",
      JobDes: "ריכוז תכנון <br> ומידע", JobRequirements: "תואר אקדמי", JobRemarks: "", TenderPublicationDate: "/Date(1794268800000)/", LastSubmittingDate: "/Date(1795478400000)/" }] } });
    const got = govPosting(feed, "07933531") as { html: string; facts: unknown };
    expect(got.html).toBe("<h1>מרכז/ת  בכיר/ה </h1><p>משרד הרווחה, תל אביב - יפו</p><div>ריכוז תכנון <br> ומידע</div><div>תואר אקדמי</div>");
    expect(got.facts).toEqual({ posted: "2026-11-10", deadline: "2026-11-24" });
    expect(listed.read(feed)).toMatchObject({ facts: { deadline: "2026-11-24" } });
    expect(govPosting(feed, "1")).toBe("closed");
    expect(govPosting("<html>down</html>", "07933531")).toBeNull();
  });

  test("picks the reader by the page's site, and the copy for Google elsewhere", () => {
    const comeet = `<script>POSITION_DATA = ${JSON.stringify({ custom_fields: { details: [{ name: "Description", value: "<p>x</p>" }] } })};</script>`;
    expect(pageData(comeet, "https://www.comeet.com/jobs/acme/B7.006/qa/C6.458")?.html).toContain("Description");
    expect(pageData(comeet, "https://careers.example.com/job/1")).toBeNull();
  });

  test("reads a portal's detail output: facts out of its lines, the title and link gone, a closed posting said so", () => {
    const out = ["Junior Developer", "Acme · Tel Aviv", "Seniority: Entry level", "Employment: Full-time", "Status: ACTIVE", "We build things.", "Requirements: Python", "", "URL: https://il.linkedin.com/jobs/view/1", ""].join("\n");
    const got = portalPlain(out);
    expect(got.closed).toBe(false);
    expect(got.facts).toEqual({ level: "entry", employment: "full_time" });
    expect(got.text).toBe("Seniority: Entry level\nEmployment: Full-time\nWe build things.\nRequirements: Python");
    expect(portalPlain(out.replace("ACTIVE", "CLOSED / EXPIRED")).closed).toBe(true);
  });

  test("a job's id is the same for its link with tracking words or without", () => {
    expect(plainUrl("https://il.linkedin.com/jobs/view/dev-123/?refId=a&trackingId=b&position=1")).toBe("https://linkedin.com/jobs/view/dev-123");
    expect(plainUrl("https://www.alljobs.co.il/Search/UploadSingle.aspx?JobID=88&utm_source=x")).toBe("https://alljobs.co.il/Search/UploadSingle.aspx?JobID=88");
    expect(jobId("https://il.linkedin.com/jobs/view/dev-123?refId=a")).toBe(jobId("https://www.linkedin.com/jobs/view/dev-123/"));
    expect(jobId("https://acme.example/jobs/1")).not.toBe(jobId("https://acme.example/jobs/2"));
    expect(jobId("javascript:alert(1)")).toBe("");
    expect(jobId("https://acme.example/jobs/1")).toMatch(/^[0-9a-z]{1,12}$/);
  });
});

describe("the job page a Telegram post links to", () => {
  test("finds a recruiting system's link in the post, and only such a link", () => {
    const post = `<b>Natural Developer</b> at CodeValue<br/>Press <a href="https://www.comeet.com/jobs/codevalue/81.009/natural/2F.579?utm_source=telegram&amp;utm_medium=x" target="_blank">here</a> to apply`;
    expect(telegramJobLink(post)).toBe("https://www.comeet.com/jobs/codevalue/81.009/natural/2F.579");
    expect(telegramJobLink(`<a href="https://example.com/jobs/1">here</a>`)).toBe("");
    expect(telegramJobLink(`<a href="https://t.me/other/5">x</a> <a href="https://www.linkedin.com/jobs/view/123">y</a>`)).toBe("https://www.linkedin.com/jobs/view/123");
    expect(telegramJobLink(`<a href="https://www.linkedin.com/company/acme">x</a>`)).toBe("");
    expect(telegramJobLink(`<a href="javascript:alert(1)">x</a>`)).toBe("");
  });

  test("takes the tracking words off a link Telegram escaped twice, and the job pages of the boards and employers the channels link to", () => {
    const lever = `<b>IC Layout Engineer</b> at Acme<br/>Press <a href="https://jobs.eu.lever.co/acme/913ec43a-f4de-4470-ac27-907240164fea?utm_source=telegram&amp;amp;utm_medium=Channel&amp;amp;utm_campaign=job-updates">here</a> to apply`;
    expect(telegramJobLink(lever)).toBe("https://jobs.eu.lever.co/acme/913ec43a-f4de-4470-ac27-907240164fea");
    for (const url of ["https://amazon.jobs/en/jobs/10597527/system-integration-student", "https://www.drushim.co.il/job/39048955/c72650f0/", "https://job-boards.greenhouse.io/acme/jobs/4012345"]) {
      expect(telegramJobLink(`<a href="${url}">apply</a>`)).toBe(url);
    }
  });

  test("never takes a company's page of all its jobs, a site off the list, a shortener, or a page that is drawn in the browser", () => {
    expect(telegramJobLink(`Blockaid looks for: Backend Engineer, Data Analyst <a href="https://www.comeet.com/jobs/blockaid/69.00B?coref=1.10.x">jobs</a>`)).toBe("");
    expect(telegramJobLink(`<a href="https://jobs.lever.co/acme">all jobs</a>`)).toBe("");
    for (const url of ["https://bit.ly/4sCUR2M", "https://grnh.se/euz5wwlb2us", "https://secrethunter.io/jobz/e4bd465093", "https://acme.wd5.myworkdayjobs.com/Acme/job/Israel-Yokneam/Engineer_JR2030081", "https://career.rafael.co.il/job/14049/", "https://acme.eightfold.ai/careers?domain=acme.com&pid=274923178347"]) {
      expect(telegramJobLink(`<a href="${url}">apply</a>`)).toBe("");
    }
  });

  test("a channel's title is matched by its role, without the company it names after it", () => {
    expect(roleOf("IC Package Layout Engineer at Mobileye", "Mobileye")).toBe("IC Package Layout Engineer");
    expect(roleOf("Software Engineer, Chip Design at NVIDIA", "NVIDIA")).toBe("Software Engineer, Chip Design");
    expect(roleOf("Integration Developer at abra", "")).toBe("Integration Developer");
    // " at " that isn't the company stays.
    expect(roleOf("Engineer at Scale Infrastructure", "Acme")).toBe("Engineer at Scale Infrastructure");
    expect(roleOf("Data Engineer", "Acme")).toBe("Data Engineer");
  });

  test("in a post listing several jobs, the link of the job asked about, never another's", () => {
    const line = (title: string, href: string) => `🔹 <a href="${href}">${title}</a><br/>🏢 Acme · 📍 Haifa<br/><br/>`;
    const digest = `📬 <b>Junior roles</b> — 3 new roles<br/><br/>`
      + line("System Integration Student", "https://amazon.jobs/en/jobs/10597527/system-integration-student")
      + line("Electrical Engineering Student", "https://www.linkedin.com/jobs/view/4491259008/")
      + line("Software/Firmware Engineering Intern", "https://jobs.lever.co/acme/73443969-f834-4d5f-bc2f-f85ac6af4dbe")
      + line("M.Sc. Student – Systems Research", "https://toga-jobs.example.com/job");
    expect(telegramJobLink(digest, "Software/Firmware Engineering Intern")).toBe("https://jobs.lever.co/acme/73443969-f834-4d5f-bc2f-f85ac6af4dbe");
    expect(telegramJobLink(digest, "Electrical Engineering Student")).toBe("https://www.linkedin.com/jobs/view/4491259008/");
    // The job's own link is off the list: none, though other jobs' links are on it.
    expect(telegramJobLink(digest, "M.Sc. Student – Systems Research")).toBe("");
    expect(telegramJobLink(digest)).toBe("");
    // One job link among other links to the web, its words not the job's: none either.
    expect(telegramJobLink(`Backend Engineer <a href="https://www.comeet.com/jobs/acme/1.00/backend/AA.111">here</a> <a href="https://acme.example/about">about us</a>`, "Backend Engineer")).toBe("");
  });
});

describe("a job board's own boxes for its job", () => {
  const words = (found: { html: string } | null) => (found?.html ?? "").replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const page = (inner: string) => `<html><head><title>Board</title></head><body><header><a href="/">חיפוש משרות</a> שלום, אורח <a href="#main">דלג לתפריט ראשי</a></header>${inner}<footer><a href="/cookies">הצהרת שימוש בעוגיות</a> הצהרת נגישות</footer><form><label>נא לבחור קובץ</label><input type="file"></form></body></html>`;
  const OTHERS = `<div class="list">${`<div class="item_job"><div class="right"><h3><a href="/j/9">Senior Backend Developer</a></h3><p>${LONG}</p></div></div>`.repeat(3)}</div>`;

  test("Gotfriends: the title, place, parts and number of the job's item, without its buttons, similar jobs or the site round it", () => {
    const html = page(`<ul class="breadcrumbs"><li><a href="/">דף הבית</a></li></ul><div class="medium-9 column"><div class="positionItem jobs_list"><div class="panel list"><div class="item">`
      + `<a href="javascript:;" class="position p-1"><h1 class="title">Junior Data Engineer בחברת סטארט-אפ</h1></a><strong class="hotornot ir">משרה חמה</strong>`
      + `<div class="item_content"><div class="inner"><section class="info meta"><dl><dd><span class="info-label">מיקום:</span> <span class="info-data">ת&quot;א והמרכז</span></dd></dl></section>`
      + `<div class="desc"><div class="title_c">תיאור המשרה:</div>${LONG}</div><div class="desc"><div class="title_c">דרישות המשרה:</div><p>- שנה ניסיון ב-Python<br>- SQL</p></div>`
      + `<div class="career_num">מס&#x27; משרה: 155294</div><div class="bottom"><button class="popupHpOpen button">שלחו קורות חיים עכשיו</button><div class="linkedIn"><a href="javascript:;">שלחו פרופיל</a></div></div></div></div></div>`
      + `<div id="similarPositions"><h2>משרות נוספות:</h2>${OTHERS}</div></div></div></div>`);
    const got = gotfriendsPosting(html)!;
    const text = words(got);
    expect(text.startsWith("Junior Data Engineer בחברת סטארט-אפ")).toBe(true);
    for (const kept of ["מיקום:", 'ת"א והמרכז', "תיאור המשרה:", "You will build and run our data pipelines", "דרישות המשרה:", "שנה ניסיון ב-Python"]) expect(text).toContain(kept);
    for (const gone of ["שלחו קורות חיים", "שלחו פרופיל", "Senior Backend", "שלום, אורח", "דלג לתפריט", "עוגיות", "נגישות", "נא לבחור קובץ", "דף הבית", "מס' משרה"]) expect(text).not.toContain(gone);
    expect(got.facts).toEqual({ jobNumber: "155294" });
    expect(pageData(html, "https://www.gotfriends.co.il/jobslobby/software/data-engineer/155294/")?.html).toBe(got.html);
    // Not a job's page (a 404, a list), or a job with no words: read as before.
    expect(gotfriendsPosting(page(`<h1>עמוד לא קיים</h1>${OTHERS}`))).toBeNull();
    expect(gotfriendsPosting(html.replace(LONG, "").replace("- שנה ניסיון ב-Python<br>- SQL", ""))).toBeNull();
  });

  test("Dialog: the title and its role and place, and the job's own words, never the salary table, the buttons or the similar jobs", () => {
    const html = page(`<nav class="breadcrumbs"><a href="/">דף הבית</a></nav><section class="page_head_job page_head"><h1 class="title_head"><span>Junior QA Engineer</span></h1>`
      + `<ul class="job_info font_s"><li><a href="/high-tech/jobs/qa">בודק תוכנה</a></li><li><a href="/x?regions=1">ת&quot;א והמרכז</a></li></ul></section>`
      + `<div class="two_cols"><div class="innerpage"><div class="col_content"><div class="job_box item_job"><div class="inner font_s"><div class="right">`
      + `<div class="top"><h4 class="title_s">על התפקיד:</h4><div class="desc">${LONG}</div></div><div class="req_list toggle"><h4 class="title_s">מה צריך:</h4>תואר במדעי המחשב<br>ניסיון ב-Selenium - יתרון</div>`
      + `<div class="on_comp toggle"><div class="in"><h4 class="title_s">על החברה:</h4><div class="desc">חברת סייבר בהרצליה</div></div></div></div>`
      + `<div class="left"><ul class="btn_cont"><li><a href="javascript:;" class="btn open_popuppage">קו"ח לכאן</a></li></ul><div class="share_cont"><div class="title">להעביר את זה הלאה</div></div>`
      + `<div class="block_earnin"><h3 class="title_block">כמה אני יכול להרוויח כבודק תוכנה</h3><ul><li>0-2 שנים 17,000 ₪</li></ul></div></div>`
      + `<div class="job_no toggle_opacity">מספר משרה: 95303</div></div></div><div class="similar_jobs" id="similar_jobs"><h3>תפקידים דומים:</h3>${OTHERS}</div></div></div></div>`);
    const got = dialogPosting(html)!;
    const text = words(got);
    expect(text.startsWith("Junior QA Engineer בודק תוכנה")).toBe(true);
    for (const kept of ['ת"א והמרכז', "על התפקיד:", "You will build and run our data pipelines", "מה צריך:", "Selenium", "על החברה:", "חברת סייבר בהרצליה"]) expect(text).toContain(kept);
    for (const gone of ['קו"ח לכאן', "להעביר את זה הלאה", "כמה אני יכול להרוויח", "17,000", "תפקידים דומים", "Senior Backend", "מספר משרה", "שלום, אורח", "עוגיות"]) expect(text).not.toContain(gone);
    expect(got.facts).toEqual({ jobNumber: "95303" });
    expect(pageData(html, "https://www.dialog.co.il/high-tech/jobs/jobpage?positionId=95303")?.html).toBe(got.html);
    expect(dialogPosting(page(OTHERS))).toBeNull();
  });

  test("Matrix: the one job's item without its buttons, its number, its title link or an empty details box; a list of jobs is no job's page", () => {
    const item = (more: string) => `<div class="job-item" id="job-item-9" job-id="80032"><button class="add-to-my-jobs">הוספת משרה למשרות שלי</button><p class="add-to-my-jobs-id">80032</p>`
      + `<a class="job-title" href="https://www.matrix.co.il/jobs/x/">דרוש/ה מפתח/ת Python</a><br><b>איזור: </b><b class="job-areas">גוש דן</b><p>${LONG}</p><p>דרישות חובה:</p><p>ניסיון ב-Python</p>`
      + `<div class="job-more" aria-expanded="false"><button>פרטים נוספים</button><div class="job-more-content"><b>דרישות:</b><br>${more}</div></div>`
      + `<div class="job-buttons"><button class="quick-cv-button"><span class="sr-only">עלאת </span>קובץ קורות חיים</button></div></div>`;
    const html = (items: string) => page(`<nav><ul><li><a href="/jobs/sap/">ERP/SAP</a></li></ul></nav><div id="content"><div class="row"><div class="col-md-8 jobs-results"><h1>דרוש/ה מפתח/ת Python</h1>${items}`
      + `<a class="wm-return-to-home-bt" href="/jobs/">חזרה לעמוד הראשי</a></div><div class="col-md-3 hide-mob"><h2>משרות חמות</h2><div class="hot-job-item"><a class="hot-job-title" href="/j/2">מיישמי/ות SAP</a><p>${LONG}</p></div></div></div></div>`);
    const got = matrixPosting(html(item("")))!;
    const text = words(got);
    expect(text.split("דרוש/ה מפתח/ת Python")).toHaveLength(2);
    for (const kept of ["איזור: גוש דן", "You will build and run our data pipelines", "דרישות חובה:", "ניסיון ב-Python"]) expect(text).toContain(kept);
    for (const gone of ["הוספת משרה", "80032", "פרטים נוספים", "דרישות:", "קובץ קורות חיים", "חזרה לעמוד הראשי", "משרות חמות", "מיישמי", "ERP/SAP", "נא לבחור קובץ", "עוגיות"]) expect(text).not.toContain(gone);
    expect(got.facts).toEqual({ jobNumber: "80032" });
    // A details box with words in it stays.
    expect(words(matrixPosting(html(item("תואר ראשון במדעי המחשב"))))).toContain("דרישות: תואר ראשון במדעי המחשב");
    expect(matrixPosting(html(item("") + item("")))).toBeNull();
    expect(pageData(html(item("")), "https://www.matrix.co.il/jobs/%D7%9E%D7%A9%D7%A8%D7%94/x/")?.html).toBe(got.html);
    // Another site's page is not read by these readers.
    expect(pageData(html(item("")), "https://careers.example.com/job/1")).toBeNull();
  });

  test("AllJobs: the job's own box by its number, never the other jobs' boxes, the hidden forms or the buttons; a job taken down is closed", () => {
    const URL8 = "https://www.alljobs.co.il/Search/UploadSingle.aspx?JobID=8920650";
    const forms = (id: string) => `<div id="job-box-errorreport${id}" class="job-box-report"><div class="job-box-report-title">דיווח על תוכן לא הולם או מפלה</div><label>שמך המלא</label><input type="text"></div>`
      + `<div id="job-box-delete${id}" class="job-delete-details"><div class="T18 B">המשרה נמחקה</div><div class="PB5">האם תרצה להסיר את המשרה מרשימת</div></div>`;
    const box = (id: string, title: string, words: string, ltr = "") => `<div id="job-box-container${id}" class="open-board"><div class="job-box job-border-regular"><div id="job-box${id}">${forms(id)}`
      + `<div class="job-content-top"><div class="job-content-top-date"> לפני 6 שעות </div><div class="job-content-top-title${ltr}"><div><a href="/Search/UploadSingle.aspx?JobID=${id}" class="N"><h2>${title}</h2></a></div><div class="T14"><a href="/Employer/HP/Default.aspx?cid=1">גב מערכות</a></div></div>`
      + `<div id="job-body-content${id}"><div class="job-content-top-location${ltr}"><b>מיקום המשרה:</b> מספר מקומות <span class="job-arrow-db"></span><div class="job-regions-box"><div><a href="/x?city=783">חולון</a></div><div><a href="/x?city=789">רמת גן</a></div></div></div>`
      + `<div class="job-content-top-type"><b>סוג משרה: </b><a href="/x?type=4">משרה מלאה</a></div><div class="job-content-top-acord"><div class="job-content-top-desc  AR RTL"><div>${words}<br /><b>דרישות:</b><br />ניסיון ב-Linux<br />Docker - יתרון</div></div>`
      + `<div class="job-content-top-desc"><a href="/Employer/HP/Default.aspx?cid=1"><b>לעוד משרות ומידע על גב מערכות &gt;</b></a></div></div></div></div>`
      + `<div class="job-content-bottom"><div class="job-button-send"><a href="javascript:void(0)">הגשת מועמדות</a></div><div class="jobid-hidden">${id}</div></div></div></div></div>`;
    // The copy for Google runs its lines together; its facts are taken when it is this job's.
    const ld = `<script type="application/ld+json">${JSON.stringify({ "@type": "JobPosting", description: `${LONG}דרישות:ניסיון ב-Linux`, identifier: { value: "8920650" }, datePosted: "2026-11-29T10:00", employmentType: ["FULL_TIME"] })}</script>`;
    // The head's stray quote (crossorigin"/>) once ran a tag on through half the page, the job's box with it.
    const html = (main: string) => `<html><head><link rel="preconnect" href="https://cds.example" crossorigin"/><title>AllJobs</title>${ld}</head><body><div id="JobResult">${main}</div>`
      + `<div class="similar">${box("8870019", "Senior Backend Developer", LONG)}</div><footer>מדיניות פרטיות</footer></body></html>`;
    const got = alljobsPosting(html(box("8920650", "מהנדס/ת DevOps בחולון", LONG)), URL8) as { html: string; facts: unknown };
    const text = words(got);
    expect(text.startsWith("מהנדס/ת DevOps בחולון גב מערכות מיקום המשרה: חולון, רמת גן סוג משרה: משרה מלאה")).toBe(true);
    for (const kept of ["You will build and run our data pipelines", "דרישות:", "ניסיון ב-Linux", "Docker - יתרון"]) expect(text).toContain(kept);
    for (const gone of ["Senior Backend", "דיווח על תוכן", "שמך המלא", "המשרה נמחקה", "להסיר את המשרה", "לעוד משרות", "הגשת מועמדות", "לפני 6 שעות", "מדיניות פרטיות"]) expect(text).not.toContain(gone);
    expect(got.facts).toEqual({ employment: "full_time", posted: "2026-11-29", jobNumber: "8920650" });
    // A job written in English, its boxes' names ending in "-ltr", is read the same way; another job's copy for Google lends it no facts.
    const english = alljobsPosting(html(box("8921037", "Software Engineer", LONG, "-ltr")), "https://www.alljobs.co.il/Search/UploadSingle.aspx?JobID=8921037") as { html: string; facts: unknown };
    expect(words(english)).toContain("Software Engineer גב מערכות מיקום המשרה: חולון, רמת גן");
    expect(english.facts).toEqual({ jobNumber: "8921037" });
    // Taken down by its employer: its box keeps the title and place, under the site's notice, and the other jobs follow.
    const down = `<div id="job-box-container8888201" class="open-board"><div class="job-box" ID="job-box8888201"><div class="job-content-top"><div class="T24" style="color:red">משרה זו סומנה ע"י המעסיק כלא אקטואלית יותר</div>`
      + `<div class="job-content-top-title-not-actual"><a href="/Search/UploadSingle.aspx?JobID=8888201"><h1>Junior System Integration Engineer</h1></a></div><div class="job-content-top-location-not-actual"><b>מיקום המשרה:</b> פתח תקווה</div></div></div></div>`;
    expect(alljobsPosting(html(down), "https://www.alljobs.co.il/Search/UploadSingle.aspx?JobID=8888201")).toBe("closed");
    expect(pageData(html(down), "https://www.alljobs.co.il/Search/UploadSingle.aspx?JobID=8888201")).toBe("closed");
    // No box of this job's (another number, a page redesigned): read as before.
    expect(alljobsPosting(html(box("8920650", "x", LONG)), "https://www.alljobs.co.il/Search/UploadSingle.aspx?JobID=1")).toBeNull();
    expect(alljobsPosting(html(box("8920650", "x", "")), URL8)).toBeNull();
  });

  test("Nisha: the title, its facts, description, requirements and company, number and day; a closed job's home page is closed", () => {
    const html = page(`<section class="job-content"><div class="col"><div class="share-button"><ul><li><a href="https://facebook.example/share">פייסבוק</a></li></ul></div><div class="wishlist-button"><button type="button">שמירה</button></div>`
      + `<h1 class="job-title">מפתח/ת Full stack</h1><ul class="job-details"><li><span>מרכז</span></li><li><span>25K-30K</span></li></ul></div>`
      + `<div class="section-content"><div class="job-desc"><h2>תיאור המשרה:</h2><p>${LONG}</p></div><div class="job-requirements"><h2>דרישות המשרה:</h2><p>4 שנות ניסיון ב-C#</p></div>`
      + `<div class="job-company"><h2>על החברה</h2><p>חברת סליקה</p></div><div class="job-id">משרה מספר: 500713</div><div class="job-date">22/10/2026</div>`
      + `<a href="/friends/" class="send-to-friend"><span>הגישו עבור חבר שלכם</span></a><a class="send-resume"><span>שליחת קורות חיים</span></a></div></section>`
      + `<section class="related-jobs"><h2 class="section-title">משרות נוספות שעשויות לעניין אותך</h2>${OTHERS}</section>`);
    const got = nishaPosting(html) as { html: string; facts: unknown };
    const text = words(got);
    expect(text.startsWith("מפתח/ת Full stack מרכז 25K-30K תיאור המשרה:")).toBe(true);
    for (const kept of ["You will build and run our data pipelines", "דרישות המשרה:", "4 שנות ניסיון ב-C#", "על החברה", "חברת סליקה"]) expect(text).toContain(kept);
    for (const gone of ["פייסבוק", "שמירה", "500713", "22/10/2026", "הגישו עבור חבר", "שליחת קורות חיים", "משרות נוספות", "Senior Backend", "שלום, אורח", "עוגיות"]) expect(text).not.toContain(gone);
    expect(got.facts).toEqual({ jobNumber: "500713", posted: "2026-10-22" });
    expect(pageData(html, "https://www.nisha.co.il/job/12917/")).toEqual(got);
    // A closed job's address sends to the home page, whose popup says so; a page with neither is read as before.
    const home = page(`<h1 class="section-title">חיפוש עבודה מעולם לא היה קל יותר</h1>${OTHERS}<div class="closed-job popup-container" role="dialog"><p class="job-title">המשרה הזו כבר נסגרה. אבל היי יש לנו עוד המון אחרות באתר</p></div>`);
    expect(nishaPosting(home)).toBe("closed");
    expect(nishaPosting(home.replace("המשרה הזו כבר נסגרה.", ""))).toBeNull();
    expect(nishaPosting(page(OTHERS))).toBeNull();
  });

  test("Shapir: the job's box in the list of all its jobs, found by the job's own address in its share links, without its buttons", () => {
    const JOB = "https://www.shapir.co.il/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/%D7%9E%D7%94%D7%A0%D7%93%D7%A1-%D7%AA-3519/";
    const box = (id: string, title: string, path: string) => `<div id="job-${id}" class="collapsible job-collapsible area-174"><div class="collapse-toggler"><div class="top"><p class="medium"> ${title} </p></div>`
      + `<div class="bottom"><div class="group"><p><img src="location.svg" alt=""> אזור ירושלים </p></div><div class="group"><p> משרה מלאה </p></div><div class="group clicked_here" role="button" tabindex="0"><div class="plus"> פרטים נוספים </div><div class="minus"> סגור </div></div></div></div>`
      + `<div class="collapse"><div><div class="top"><h4> תיאור המשרה </h4><div><p>${LONG}</p><p>דרישות:<br />תואר בהנדסה אזרחית &#8211; חובה</p></div></div>`
      + `<div class="bottom"><a href="#" role="button" class="btn popup-toggler">שלח קו"ח</a><div class="social"><p> שתפו </p><ul><li><a href="https://api.whatsapp.com/send?text=https://www.shapir.co.il${path}">וואטסאפ</a></li>`
      + `<li><a href="https://www.shapir.co.il${path}" class="copy-job-link" data-url="https://www.shapir.co.il${path}">העתקת קישור</a></li></ul></div></div></div></div></div>`;
    const html = page(`<h1>בונים קריירה.</h1>${box("6150", "מנהל.ת עבודה משרה 3400", "/%d7%9e%d7%a9%d7%a8%d7%95%d7%aa/other-3400/")}${box("6151", "מהנדס.ת ביצוע ביהוד משרה 3561", "/%d7%9e%d7%a9%d7%a8%d7%95%d7%aa/%d7%9e%d7%94%d7%a0%d7%93%d7%a1-%d7%aa-3519/")}`);
    const got = shapirPosting(html, JOB)!;
    const text = words(got);
    expect(text.startsWith("מהנדס.ת ביצוע ביהוד משרה 3561 אזור ירושלים משרה מלאה תיאור המשרה")).toBe(true);
    for (const kept of ["You will build and run our data pipelines", "דרישות:", "תואר בהנדסה אזרחית"]) expect(text).toContain(kept);
    for (const gone of ["מנהל.ת עבודה", "פרטים נוספים", "סגור", 'שלח קו"ח', "שתפו", "וואטסאפ", "העתקת קישור", "בונים קריירה"]) expect(text).not.toContain(gone);
    // Its number as the box says it now, which can be newer than its address's.
    expect(got.facts).toEqual({ jobNumber: "3561" });
    expect(pageData(html, JOB)).toEqual(got);
    // No box with this job's address: read as before, never another box (its "#" button is no address of its own).
    expect(shapirPosting(html, "https://www.shapir.co.il/%D7%9E%D7%A9%D7%A8%D7%95%D7%AA/no-such-9999/")).toBeNull();
  });

  test("a description's line break escaped twice between two tags is no line of its own", () => {
    const got = jsonLdPosting(`<script type="application/ld+json">${JSON.stringify({ "@type": "JobPosting", description: `<p>${LONG}</p>\\n<p>What you'll do:</p>\\n\\n<ul><li>C:\\new code</li></ul>` })}</script>`)!;
    expect(got.html).toContain("</p>\n<p>What you'll do:</p>\n<ul>");
    expect(got.html).not.toContain("</p>\\n");
    // One inside the words stays as written.
    expect(got.html).toContain("C:\\new code");
  });

  test("a recruiting system's page for a job it no longer has is a closed job's, as other sites' notices are", () => {
    for (const t of ["Thanks for your interest in {{company.name}}.\nWe're sorry, but there are currently no open positions.", "We don't have any open positions at this time.", "The position may have been closed or the link is incorrect.", "אין כרגע משרות פתוחות בחברה"]) expect(closedNotice(t)).toBe(true);
    for (const t of ["Open positions: Backend Engineer, Data Analyst", "We are opening new positions in Haifa.", "There are no open questions left after the interview.", "יש לנו משרות פתוחות בתחום"]) expect(closedNotice(t)).toBe(false);
  });
});
