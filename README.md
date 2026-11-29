<div align="center">

<img src="media/hills-day.png" alt="The scene at the foot of Navira's home page: a path across green hills under a pale sun, with a checkpoint and a count for each stage of the search, from a ready profile to an offer" width="100%">

### Find jobs. Rank them. Apply.

Navira is a job-search app that runs on your own computer. It searches Israeli
job boards, employers' career pages and Telegram channels, reads every posting,
scores it against your profile, and writes a one-page CV for the jobs worth
sending. You use it in Hebrew, on the computer or from your phone.

<a href="https://pip-site-production-8fff.up.railway.app"><img src="https://img.shields.io/badge/%E2%96%B6%20Get%20Navira-Windows%20%7C%20macOS-007354?style=for-the-badge" alt="Get Navira for Windows or macOS"></a>

<img src="https://img.shields.io/badge/Bun-1.4-000000?logo=bun&logoColor=white" alt="Bun 1.4">
<img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white" alt="React 18">
<img src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript, strict">
<img src="https://img.shields.io/badge/Claude-Agent%20SDK-D97757?logo=anthropic&logoColor=white" alt="Claude Agent SDK">
<img src="https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white" alt="Python 3.10+">
<img src="https://img.shields.io/badge/LaTeX-LuaLaTeX-008080?logo=latex&logoColor=white" alt="LuaLaTeX">
<img src="https://img.shields.io/badge/tests-1%2C501-007354" alt="1,501 tests">

<img src="media/reel-home-to-job.gif" alt="The app in motion: the home page's next step and its four tiles, a scroll down to the path across the hills, My jobs sorted by score, then a job's page scrolled down to how well it fits and the skills it asks for" width="900">

<i>Recorded from the running app with a demo account, at real speed: the next
step on the home page, the path across the hills, My jobs, and a job's page down
to how well it fits.</i>

</div>

---

## What it is

Everything runs on your machine. A small Bun server serves a React interface,
keeps your profile, CVs and job list in a `user/` folder that is never
committed, and talks to the AI through your own subscription: Claude through
the **Claude Agent SDK**, or ChatGPT through OpenAI's Codex. The phone-access
site only passes requests along, so your data stays on your computer.

Once a day Navira searches AllJobs, Drushim, JobMaster, LinkedIn and freehire,
9 Telegram channels of job posts, hundreds of employers' own job lists and the
career pages it discovers on its own, all with no AI. It reads each posting the
way a crawler would, leaves out what doesn't fit your search by plain rules,
and gives every job an automatic score from its words. For the best few it
builds a CV in LaTeX with a few calls to the AI, checks that it fits one page,
and sends it to you by email or through a Telegram bot of your own. Between
daily runs, **live alerts** can watch the search every few minutes and tell you
about each new job as it lands. The AI scores a job only when you ask, with one
call.

The stack is TypeScript on Bun 1.4 throughout: React 18 on the front, a Bun
HTTP server with server-sent events on the back, Python 3 tools for fetching,
guarding and keeping the job list, LuaLaTeX for the CVs, and an Inno Setup
installer with a C# tray launcher. The interface has a light and a dark theme,
and an installer for Windows and macOS sets everything up and updates itself.

## Finding jobs

<table>
<tr>
<td width="50%"><img src="media/search-jobs.png" alt="The jobs page: a large question asking what to search for today, a search box for a role, technology or company, the user's roles as chips under it, and filters for place, work mode and level"></td>
<td width="50%"><img src="media/my-jobs-list.png" alt="My jobs: counts of all, saved and newly found jobs, a search and filters, then the jobs in rows with their score, company, place and quick actions, the best fits first"></td>
</tr>
<tr>
<td align="center"><b>Search in plain words.</b> Type a role or pick one of
yours, and Navira searches the boards and career pages for it. The smart search
lets the AI look further and judge what it finds.</td>
<td align="center"><b>Everything Navira found, sorted by fit.</b> Scores from 0
to 100 in groups: the best fits, worth a look, less fitting and not scored yet.
A job your search's rules leave out (its place, its language, or a level above
yours) isn't listed at all.</td>
</tr>
</table>

## A page for every job

<table>
<tr>
<td width="50%"><img src="media/job-page-top.png" alt="A job's page: the title in large type, the company, place and date above it, the apply and save buttons, and three coloured tiles for the work mode and office days, the pay, and the AI's score of 91"></td>
<td width="50%"><img src="media/job-page-fit.png" alt="Lower on the same page: three numbered reasons the job fits and two things missing, then the skills the posting asks for in two columns, required and an advantage, ticked where the profile has them"></td>
</tr>
<tr>
<td align="center"><b>Read like a crawler, no AI.</b> Opening a job reads its
page: the work mode and office days, the pay when the posting gives it, the
years it asks for, and the posting under its own headings.</td>
<td align="center"><b>The AI only when you ask.</b> One call scores the job
against your profile and says why it fits and what's missing. It is saved, so
opening it again costs nothing. The skills under it are ticked from your
profile with no AI.</td>
</tr>
</table>

## New jobs as they appear

<div align="center">
<img src="media/new-jobs-today.png" alt="The new jobs page: filters by the employer's group with a count on each, then the jobs the live alerts told today, one row each with its time, title, company, place and the first lines of its posting" width="720">
<br>
<i>With live alerts on, each new job reaches you by email, on Telegram, on the
computer with a sound, and under the bell on the site. This page keeps what they
told for 30 days.</i>
</div>

## Applying

<table>
<tr>
<td width="50%"><img src="media/applications-timeline.png" alt="My applications: a yellow panel counting the ones still unanswered, then a timeline by month with each application's day, company, role, documents, next step and status"></td>
<td width="50%"><img src="media/chat-conversation.png" alt="A conversation preparing for an interview at Kineret Data, with the plan it wrote attached as a file, and the list of conversations, projects and pinned chats beside it"></td>
</tr>
<tr>
<td align="center"><b>Every application on one timeline.</b> Month by month,
each with its documents, what to do next and its status. One sent two weeks ago
or more with no answer is marked and its days are counted.</td>
<td align="center"><b>Talk to Navira.</b> Conversations run the same Claude Code
commands as the terminal (<code>/apply</code>, <code>/interview</code>,
<code>/setup</code> and the rest), take attached files, and keep to projects,
pins and an archive, with voice typing in Hebrew or English.</td>
</tr>
</table>

## Where the jobs come from

<table>
<tr>
<td width="50%"><img src="media/portals-sources.png" alt="The portals page: a large heading, the counts beside it, and four coloured cells for posts and groups, employers, recruiting platforms and job sites, each with its count"></td>
<td width="50%"><img src="media/companies-hiring.png" alt="Companies hiring now: a big search on one line, then one row per company with its best score, its name, where its jobs are and how many"></td>
</tr>
<tr>
<td align="center"><b>Every source in one place.</b> Four cells open the job
sites, the recruiting platforms, the employers and the posts and groups. Each
place shows how it is covered, when it was last checked, and a switch.</td>
<td align="center"><b>Companies hiring now.</b> One row per employer with its
best fit as a big number, where its jobs are and how many. Opening one lists its
jobs under it.</td>
</tr>
</table>

## Your profile and your work

<table>
<tr>
<td width="50%"><img src="media/profile-poster.png" alt="The profile: the name very large across the page, the headline beside the contact details and languages, and a black band at the foot with the profile's health"></td>
<td width="50%"><img src="media/portfolio-page.png" alt="The portfolio page: the candidate's name and headline on a dark band, and project cards with their own images under it"></td>
</tr>
<tr>
<td align="center"><b>Your profile as a poster.</b> Your name across the page,
the profile's health out of 100 with every check behind it, and your roles and
studies on one timeline, all from the one Markdown file every CV is written
from.</td>
<td align="center"><b>A portfolio from your real work.</b> Navira scans your
GitHub and your project folders, picks what is worth showing, writes a case
study for each, and can build a portfolio site.</td>
</tr>
</table>

## Home, by day and by night

<table>
<tr>
<td width="50%"><img src="media/home-next-step.png" alt="The home page: one very large sentence saying there is an interview at Kineret Data, a link to prepare for it, and four flat coloured tiles below"></td>
<td width="50%"><img src="media/hills-night.png" alt="The same path across the hills in the dark theme: dark hills, a full moon with craters, small stars and grey clouds"></td>
</tr>
<tr>
<td align="center"><b>The next step first.</b> The home page opens on one
sentence saying what to do now, with the company's name underlined by hand,
then four tiles and your best jobs.</td>
<td align="center"><b>The path at night.</b> At the foot of the page a path
climbs the hills through six stages, from a ready profile to an offer. In the
dark theme the sun becomes a full moon over a sky of stars.</td>
</tr>
</table>

## In your pocket

<div align="center">
<img src="media/mobile-sign-in.png" alt="Signing in on a phone" width="170">
<img src="media/mobile-home.png" alt="The home page on a phone" width="170">
<img src="media/mobile-my-jobs.png" alt="My jobs on a phone" width="170">
<img src="media/mobile-job.png" alt="A job's page on a phone" width="170">
<img src="media/mobile-profile.png" alt="The profile on a phone" width="170">
<br>
<i>Sign in from a phone and use the whole app. Every request goes through the
site to your computer, which keeps everything.</i>
</div>

## How it works

<details>
<summary><b>From a link to a posting, with no AI (the crawler)</b></summary>
<br>

```text
link ─▶ fetch_page.py ─▶ the site's own data, or the page ─▶ posting_guard.py ─▶ lines with ## and • ─▶ facts, years, skills
```

1. **Fetch.** `tools/fetch_page.py` downloads the page. LinkedIn and freehire
   jobs come through their own command-line readers instead, and a Telegram
   post through its embed.
2. **Prefer the site's own data.** `web/posting-read.ts` looks for a
   schema.org `JobPosting`, Comeet's position data, Greenhouse's public API
   and Apple's router data before falling back to the page's text, because
   those carry the posting without the site's menus.
3. **Guard it.** `tools/posting_guard.py` removes hidden HTML and flags lines
   that read like instructions to an AI. With `--marks` it keeps headings as
   `## ` and list items as `• `, so the page can show the posting under its
   own headings.
4. **Read the facts from the words.** `web/experience.ts` finds the years the
   posting asks for. `web/posting-words.ts` finds up to 12 skills from a list
   of 103, marks each as required or an advantage by the line or heading it
   sits under, and reads the kind of job, the work mode and the office days.

**Worked example** (from `web/postings.test.ts`). An 11-line page with
"Hybrid: 3 days a week in the office", "2+ years of experience with Python",
"SQL", and "Airflow" under a "Nice to have" heading gives a hybrid job with 3
office days, 2 years asked, and the chips Python and SQL (required, both in
the profile) and Airflow (an advantage). No AI was called.

</details>

<details>
<summary><b>From a posting to a score with no AI (the automatic score)</b></summary>
<br>

```text
posting ─▶ skills, years, title, area ─▶ 4 parts from 0 to 1 ─▶ weighted total ─▶ the list
```

Every job on the list gets one, from its words alone (`web/match.ts`):

| Part | Weight | What it measures |
|---|---|---|
| Skills | 45% | the skills the posting names that your profile shows, a required one counting twice an advantage |
| Role | 25% | the title's words against your roles, in English or Hebrew |
| Years | 20% | the years it asks against the level you search for |
| Place | 10% | your rating of its area |

A job whose posting isn't read yet is scored by its title and area alone,
with its skills counted as unknown, so it never reaches 75 before it is read.
The daily run drafts CVs by this score, or by the AI's when you asked for
one. An automatic score needs 15 points more than the lowest score set for
the AI's, since a keyword match runs higher.

**Worked example** (with `web/match.ts` itself). A "Junior Backend Developer"
posting in a near area asking 1 year, with 4 required skills of which your
profile has 3: skills `(3 × 2 + 0.3 × 2) / (4 × 2 + 2) = 0.66`, role 1, years
1, place 1, so `0.45 × 0.66 + 0.25 + 0.20 + 0.10 = 0.847`, a score of 85. The
same job before its posting is read scores 69.

</details>

<details>
<summary><b>From a posting to a score (the ranking, when you ask)</b></summary>
<br>

```text
posting ─▶ one AI call ─▶ 4 scores and 2 gates ─▶ weighted total ─▶ band ─▶ rank_state.py ─▶ the list
```

The posting is wrapped between two random marker lines and labelled untrusted
data, then scored against your profile and search settings on four
dimensions:

| Dimension | Weight |
|---|---|
| Technical | 30% |
| Experience | 25% |
| Behavioral | 15% |
| Career | 30% |

Two gates can veto a job whatever its score: **location** (your preferred,
acceptable, borderline and excluded areas) and **language** (a language you
don't list). The total falls into a band:

| Score | Band |
|---|---|
| 75 and up | Strong fit |
| 60 to 74 | Good fit |
| 45 to 59 | Moderate fit |
| 30 to 44 | Weak fit |
| below 30 | Poor fit |

**Worked example.** Scores of 80, 70, 60 and 75 give
`0.30 × 80 + 0.25 × 70 + 0.15 × 60 + 0.30 × 75 = 24 + 17.5 + 9 + 22.5 = 73`,
a good fit. `tools/rank_state.py apply` writes it into the list.

</details>

<details>
<summary><b>Leaving out what a junior shouldn't see (the years filter)</b></summary>
<br>

```text
posting ─▶ each line ─▶ skip the advantages ─▶ years asked ─▶ the most asked ─▶ 3 or more on a junior search ─▶ left out
```

1. **Read every line.** `web/experience.ts` matches "3-5 years", "4+ years",
   "at least 2 years", "5 years of experience", "3+ שנות ניסיון", "ניסיון של
   שנתיים" and number words, in English and Hebrew.
2. **Skip what isn't a requirement.** Lines that call something an advantage,
   a plus or preferred (or "יתרון") don't count, and neither do years over 15,
   which are a company's age.
3. **Take the most asked.** "5+ years in software, 2+ in Python" asks for
   five.
4. **Check the title too.** Senior and its Hebrew names always count as
   senior. Lead, principal, staff, head, director, VP, chief, architect and a
   manager of a team or of engineering count too, unless the title also says
   junior, entry, graduate, intern, student, trainee or associate.

The ranking applies this before its AI call, and a job's page applies it when
it opens. Navira also reads every listed posting in the background, one at a
time, 1.5 seconds apart and at least 5 seconds between two pages of the same
site, so the list knows each job's years and its automatic score. A site that
turns Navira away rests for 6 hours, and one whose robots.txt says no rests
for a day. The background reading never reads LinkedIn.

**Worked example.** "4+ years of hands-on experience in machine/deep learning
or computer vision." gives 4 years. On a junior search the job is written to
the list as `filtered` with the reason `years`, is left out of My jobs, and
costs no AI call.

</details>

<details>
<summary><b>From a new posting to your phone (the live alerts)</b></summary>
<br>

```text
quick lane, every 15 minutes ─┐
                              ├─▶ stored ─▶ posting read ─▶ level check ─▶ email, Telegram, the computer, the bell
sweep, every 30 minutes ──────┘
```

1. **Two lanes at their own pace.** The quick lane searches LinkedIn and
   freehire for the last day, newest first, and the Telegram channels, in
   about ten seconds. It runs every 5, 10, 15, 30 or 60 minutes, 15 by
   default. The sweep reads the Israeli boards and the employers' own sites
   every half hour and takes about a quarter of an hour, most of it some 400
   employers read through AllJobs one page at a time.
2. **Sites rest.** An employer's site is read again only when its last check
   is old enough, and one whose last check found nothing rests six hours.
3. **Told when it's ready.** A job is told the moment it is stored and its
   posting read. A job above the level you search for is never told.
4. **Out of the way.** A lane starts only while neither the daily run nor a
   search of your own is going, and never twice at once.
5. **Where it reaches you.** By email, on your Telegram bot, on the computer
   with a sound when no page is open, and under the bell on the site. The
   alerts are off until you turn them on in the settings.

</details>

<details>
<summary><b>From your profile to a health score (profile health)</b></summary>
<br>

```text
01-candidate-profile.md ─▶ parse into parts ─▶ 12 checks in 6 groups ─▶ round(100 × met / 12)
```

| Group | Checks |
|---|---|
| Basics | name, email, phone, location, LinkedIn |
| Languages | at least one |
| Skills | at least 5 |
| Experience | at least one role, dates for each, points for each |
| Education | at least one |
| Projects | at least one |

**Worked example.** A profile with a name, an email and a degree meets 3 of
the 12 checks: `round(100 × 3 / 12) = 25`. The profile's black band shows the
number, and each unmet check has a button that takes you to fix it.

</details>

<details>
<summary><b>A phone that reaches your computer (the relay)</b></summary>
<br>

```text
phone ─HTTPS─▶ site on Railway ─▶ the WebSocket your computer opened ─▶ Navira ─▶ user/
```

1. **The computer calls out.** Navira opens a connection to the site when it
   starts, so nothing at home is opened to the internet.
2. **The site only passes requests along.** It keeps each computer's id, its
   account's name and a hash of the key it connects with, in SQLite, and
   one-time pairing codes in memory for two minutes. No passwords and no files.
3. **The computer checks the password.** A phone's sign-in goes through to
   the computer, which holds the account.
4. **Several computers, one account.** Each computer asks the others for the
   account's files and takes whatever is newer, sealed with the account's key.
   A replaced file is kept aside for a week, and files over 40 MB stay put.

</details>

<details>
<summary><b>Install once, update by itself (installer and updates)</b></summary>
<br>

```text
NaviraSetup.exe ─▶ Bun 1.4.4, Python 3.14.9, MiKTeX 25.12 (each SHA-256 checked) ─▶ tray launcher ─▶ update check every 3 minutes
```

1. **Per-user install.** Inno Setup installs into your own profile, then
   downloads Bun, Python and MiKTeX, each checked against a pinned SHA-256.
2. **A tray launcher.** A small C# launcher starts Navira, opens it in your
   browser and puts Navira's icon in the tray.
3. **Updates.** It checks the site 60 seconds after starting and every 3
   minutes after that, waits until Navira isn't busy, checks the update's
   signature, verifies the download against it and installs it silently. A
   page open at the time shows that it is updating and carries on when it's
   done.
4. **Signed.** The site's offer is signed with a key that never leaves the
   computer Navira is built on (`installer/signing.ts`), and the launcher and the
   Mac's update check it, so whoever took over the site couldn't push a
   program of their own to installed copies.
5. **macOS.** A one-line install script sets up the same pieces with TinyTeX,
   launchd agents and a menu-bar icon.

</details>

## Run it locally

### Prerequisites

- Windows 10 or 11, or macOS
- [Bun](https://bun.sh) 1.4 or newer
- Python 3.10 or newer
- A TeX distribution with LuaLaTeX (MiKTeX or TinyTeX), for the CVs
- For the AI parts, a Claude plan signed in to Claude Code, or ChatGPT through
  Codex. Without one, everything that needs no AI still works.

Or skip all of this and take the installer from
[the site](https://pip-site-production-8fff.up.railway.app).

### 1. Get it

```bash
git clone https://github.com/seanfourman/Navira.git
cd Navira
```

### 2. Run it

```bash
cd web
bun install
bun run server.ts
```

On Windows, `start-web.cmd` does both. Open <http://127.0.0.1:4174>. The first
visit walks you through making an account, uploading your CV and setting up
the search, and fills a `user/` folder with your own copies of the profile
templates. `python tools/init_user.py` makes that folder for the command-line
route.

### Settings

| Variable | Default | What it sets |
|---|---|---|
| `JOB_WEB_PORT` | `4174` | Where the local server listens |
| `JOB_WEB_NO_BROWSER` | unset | Set, the server starts without opening a browser window |
| `PIP_SITE` | unset | The phone-access site to pair with; unset keeps Navira on the computer |

Everything else (where to search, your areas, roles, salary, the daily run,
the alerts and where they're sent) lives on the app's settings page, saved in
`user/`.

## Scripts

| Command | What it does |
|---|---|
| `start-web.cmd` | Installs the app's packages and starts Navira (Windows) |
| `cd web && bun run server.ts` | Starts the local server |
| `cd web && bun test` | The app's tests (545) |
| `python -m pytest tests` | The tools' tests (956) |
| `python templates/cv/one-page-clean/build.py <company>_<role>` | Builds one CV, checks it fits one page, and saves the PDF |
| `bun installer/build.ts` | Builds `NaviraSetup.exe` (needs Inno Setup 6) |
| `bun site/server.ts` | Runs the phone-access site locally, on port 4180 |
| `bun site/deploy.ts --yes` | Deploys the site to Railway (needs the Railway CLI) |

## Commands

The Claude Code commands work in a conversation with Navira or in a terminal
opened in the repository.

| Command | What it does |
|---|---|
| `/setup` | Builds your profile from your CV, LinkedIn export and answers |
| `/apply` | Evaluates a posting, then writes and checks a tailored CV, in a few calls to the AI |
| `/apply --full` | The same as an agent, with company research, a reviewer and a cover letter, at many times the cost |
| `/job-scraper` | Finds new postings through the installed job-board readers |
| `/rank` | Scores the jobs the search collected |
| `/interview` | Prepares you for a scheduled interview |
| `/expand` | Finds competencies hidden in your documents and public profiles |
| `/upskill` | Compares tracked postings with your profile and plans what to learn |
| `/outcome` | Records what happened to an application |
| `/gmail-sync` | Reads application updates from your Gmail |
| `/html-report` | Builds a dashboard of your applications |
| `/notion-sync` | Pushes ranked jobs and applications to a Notion database |
| `/add-portal` | Adds a search skill for another job board |
| `/add-template` | Registers a CV or cover-letter template of your own |
| `/portfolio` | Picks your best projects and builds a portfolio |
| `/readme` | Writes a README like this one for a project |
| `/brag-slim` | Turns a project into a short launch video |
| `/reset` | Resets your profile data |

## Routes

| Route | Page |
|---|---|
| `/` | Home: the next step and the path so far |
| `/welcome` | The first-run introduction |
| `/jobs` | Searching for jobs |
| `/saved` | My jobs: what Navira found and what you saved |
| `/new` | The new jobs the live alerts told |
| `/job/<id>` | A job's own page |
| `/apps` | Your applications |
| `/chat` | Conversations with Navira |
| `/profile` | Your profile |
| `/companies` | Companies hiring now |
| `/portals` | The boards, career pages and channels Navira reads |
| `/portfolio` | Your portfolio |
| `/rules` | The rules every CV follows |
| `/files` | Your CVs and cover letters |
| `/cv/<name>`, `/letter/<name>` | A CV or a cover letter in the editor |
| `/tools` | All the commands, each with what it does |
| `/settings` | Search, AI, daily run, alerts, phone access |

## API

The local server answers the interface under `/api`. Everything but the
account routes is behind the account's sign-in. The parts, grouped:

```text
Account    me, login, logout, account, account/name, accounts/open   before sign-in
State      state, settings, profile, rules, checks, files, file, uploads   signed in
Jobs       search, scrape, rank, saved, sources, portals, portals/scan     signed in
Alerts     alerts/told                                                     signed in
A job      job/open, job/<id>, job/<id>/again, job/<id>/ai                 signed in
Applying   applications/status, ats-terms, transcript                      signed in
Navira     sessions, sessions-search, projects, automation, portfolio      signed in
Setup      intro, ai-login, remote                                         signed in
Peers      peer/                                            through the site only
```

## Architecture

```text
 phone ──HTTPS──▶ site (site/, Railway) ◀──WebSocket── ┐
                                                       │
 browser ──HTTP + SSE──▶ Bun server (web/server.ts) ───┤
      React UI (web/ui)        │                       │
                               ├─▶ user/  profile, CVs, job list, postings (never committed)
                               ├─▶ AI     Claude Agent SDK, Codex (your own login)
                               ├─▶ tools/ fetch_page, posting_guard, rank_state, scrape_state (Python)
                               ├─▶ boards, career pages, Telegram (web/boards.ts, web/portals.ts, .agents/)
                               ├─▶ alerts, email, your Telegram bot (web/alerts.ts, web/telegram-bot.ts)
                               └─▶ LuaLaTeX (templates/cv/one-page-clean/build.py)
```

### Code map

| Path | What it does |
|---|---|
| `web/server.ts` | The local server: the API, live updates, the daily run, the job list's writes |
| `web/ui/` | The React interface; most pages in `views/` are a file for the logic and a `*-view.tsx` file for the page |
| `web/public/navira*.css` | The design: one set of colour and type tokens and a stylesheet per page |
| `web/postings.ts` | A job's own page: reading it, the AI on request, the background reading |
| `web/posting-read.ts` | Readers for sites' own posting data |
| `web/posting-words.ts` | Skills and work facts from a posting's words |
| `web/experience.ts` | The years a posting asks for, senior titles, the junior filter |
| `web/match.ts` | The automatic score: a job's fit from its words, with no AI |
| `web/ranker.ts` | The ranking run and its instructions to the AI |
| `web/applier.ts` | Applying for a job: the AI writes, the server does the rest |
| `web/boards.ts`, `web/portals.ts`, `web/discover.ts` | Israeli boards, listed career sites and channels, newly found employers |
| `web/scraper.ts` | The smart search |
| `web/alerts.ts`, `web/alerts-told.ts` | The live alerts and the jobs they told |
| `web/telegram-bot.ts` | The daily run's CVs and the alerts on your own Telegram bot |
| `web/agent.ts`, `web/ai.ts`, `web/codex.ts` | Conversations and the AI engines |
| `web/threads.ts`, `web/uploads.ts` | Conversations' places in the list, and the files attached to them |
| `web/automation.ts` | The daily run and its email |
| `web/auth.ts`, `web/accounts.ts`, `web/sync.ts`, `web/remote.ts` | Accounts, several on one computer, syncing between computers, the connection to the site |
| `site/` | The phone-access site and its deploy |
| `installer/` | The Windows installer, its tray launcher and the macOS install script |
| `templates/cv/one-page-clean/` | The one-page CV template, its build and its checks |
| `tools/` | Python tools: fetching, the posting guard, the job list's state |
| `.claude/`, `.agents/` | Claude Code commands and skills, the job boards' command-line readers |
| `user/` | Your own data, made from `templates/user/`; never committed |

## Notes

- The interface is in Hebrew. An English version exists in the code but is
  switched off until it is ready. The CVs are written in English.
- The installer isn't code-signed, so Windows Defender's cloud check can flag
  it.
- The AI runs on your own Claude or ChatGPT plan, so its limits are your
  plan's.
- The job sources are built for the Israeli market.
- The macOS installer and its menu-bar app have been tested on one Mac.
- The background reading never reads LinkedIn. A LinkedIn posting is read when
  you open or rank the job, or when a live alert finds it.
- Each computer keeps its own `user/` folder. The site syncs an account's
  files between its computers but doesn't store them.
- `PIP_SITE` and a few internal ids keep the app's name from before Navira.

## Data and credits

- **Built on [ai-job-search](https://github.com/ai-job-search-dev/ai-job-search)**
  by Mads Lorentzen and its contributors (MIT). From it come the Claude Code
  commands and skills (`/apply`, `/rank`, `/setup`, `/interview` and the rest),
  the evaluation framework, the job-list tools (`rank_state.py`,
  `scrape_state.py`, `posting_guard.py`, `fetch_page.py`), the LinkedIn,
  freehire and Danish job-board readers, the cover-letter template and most of
  the Python tests. Its README is kept in
  [docs/framework-README.md](docs/framework-README.md).
- **humanizer** by Siqi Chen (MIT), unchanged in `.claude/skills/humanizer/`.
- **Fonts:** Libre Baskerville, Inter Tight, DM Mono and Heebo (SIL Open Font
  License), served from `web/public/fonts/`.
- **Icons:** Lucide (ISC).
- **Common passwords:** the entries of 8 characters or more from SecLists'
  10,000 most common (MIT).
- **AI:** the Claude Agent SDK (Anthropic) and Codex (OpenAI).
- **PDF:** pdf-lib (MIT).
- **Hosting:** Railway, for the phone-access site.

Released under the [MIT license](LICENSE).
