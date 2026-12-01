# CV Rules

This is the one place that controls how this user's CVs are made. Every other file points here, and if one disagrees, this file wins. The aim is the strongest CV a hiring manager will believe, for this one posting, built on what hiring research and the largest employers say works (`.claude/skills/job-application-assistant/10-cv-best-practices.md` holds the evidence). Facts about the user live in `user/profile/01-candidate-profile.md`; search settings, salary and field preferences live on the interface's settings screen; and the limits and banned wording the build enforces live in `user/cv_checks.json`, which the rules screen edits. Both this file and the profile apply to cover letters too.

<!-- SETUP: The introduction and /setup add this user's own rules below. Until then these general rules apply. -->

## How a CV gets made

1. `/apply` takes a posting, checks the hard requirements, and scores the job.
2. It drafts `user/cv/main_<company>_<role>.tex` from the master CV, using facts from the profile and the rules below.
3. A reviewer reads the draft as a hiring manager and returns edits.
4. `python templates/cv/one-page-clean/build.py <company>_<role>` refuses banned wording, compiles, enforces the layout limits, and saves `user/documents/applications/<company>_<role>/<the user's name> - Resume.pdf`.
5. The posting is archived beside it, and `ats.py` scores the CV and saves its scorecard: the CV measured against what the largest employers publish.
6. The user gets the PDF, the score, what was added beyond the profile, and the requirements left as gaps, and sends it themselves. Nothing is sent to an employer automatically.

## Who reads it

A recruiter skims it for 6 to 30 seconds, a hiring manager reads it more closely, and an interviewer may ask about any line. The CV wins all three when:

- the top third (the role line, the summary and the first role) shows at a glance that the candidate fits this posting;
- every line says what they built or owned and why it mattered, in words someone outside their team understands;
- every line holds up through two minutes of questions.

## Truth, never bent

- **Never invent**, whatever the posting asks for: employers, job titles, dates, degrees, grades, certifications, security clearance, years of experience, numbers, results, or anything that happened (a project, a feature, an incident, an achievement).
- **Credit as the profile records it.** "Built" or "created" only for what the candidate created; "extended" or "added" where someone else built the base.
- **Job titles exactly as the profile shows them.**
- **A skill not used in a job or project goes in Technical Skills only,** never in a bullet.
- **Tell the user every time** what was added beyond the profile and which requirements stayed gaps, so they can prepare.

## Aim it at the posting

- **The required qualifications the candidate really meets are visible,** under the posting's own words, the most important first. Preferred ones follow where they fit.
- **Don't chase every keyword.** A CV that ticks everything is not believable, and a skills list padded with tools never used reads as stuffing to people and to AI screeners alike. An honest gap is fine.
- **Most relevant first, in every section.** Work that doesn't serve this posting shrinks or goes.

## Bullets

- **One bullet, one real piece of work, at the level of the product:** what the candidate built or owned, what it does for its users or the business, the stack in the posting's words, and a result or scale where the profile has one.
- **How it works inside is for the interview.** The mechanism of a fix (a database operator, a configuration setting, a memory figure) stays off the CV: it is the story told when asked. The one exception is a posting about exactly that area, and then the line is written as its outcome.
- **The biggest work first:** whole features and systems in production before fixes and improvements.
- **A specific verb first, in the past tense.** Never "responsible for", "helped", "worked on" or "involved in", and no verb twice in one role.
- **Numbers that make the candidate look stronger, or none.** No activity counts (commits, test files, lines of code). A metric only a specialist can judge, or a before-and-after jump from a weak start, stays off.
- **Length:** 4 to 6 bullets for the most relevant role, fewer for the rest, and one line or the title alone for unrelated older jobs.

## The top of the page

- **Role line:** `ROLE | AREA`, where the role fits both the posting and the candidate's real experience, and the area is a field of work, never a language or framework.
- **Summary**, in the line count the build sets: who the candidate is, their strongest proof for this posting, and the stack in the posting's words. No character adjectives, no "I", no objective, and nothing a bullet already says.
- **Contact line:** email, phone, and the LinkedIn and GitHub or portfolio addresses written out. Never a city or an address.

## Technical Skills

- **Only what this posting values and the candidate can discuss for five minutes.** Fewer relevant skills beat many. The build caps the count, and the cap is a ceiling, not a target.
- **Three to five plain categories,** ordered by what the posting stresses. Never a category invented to echo the posting.
- **Tools as their makers spell them.**

## Projects

Only when they prove something the posting asks for that the jobs don't: one or two, linked, with a result. A short page is fine; never add a project to fill space.

## Education and the rest

- The degree as the profile names it, the institution and the months, with a GPA or distinction when it is strong. No course grades.
- Additional Information: languages with their levels, military service in one line, availability when it helps.
- Never on a CV: an address or city, salary, an ID number or a photo.

## The last check

Read the finished CV as a hiring manager with 30 seconds. For each line: would someone outside the team understand what was built and why it mattered? Could the candidate defend it for two minutes? Does it make them stronger for this job? Rewrite or cut any line that fails. Passing the build only proves the form.

## What stops the build

The build checks CVs only, so a cover letter follows these rules without that check. Fix a refusal by rewriting the text, never by changing the layout, the font size or the limits. Read `user/cv_checks.json` before drafting: `limits` holds the summary's lines and the skills ceilings, `banned` the wording that stops the build, grouped by reason.

## The ATS score

`ats.py` scores each CV by the share of the posting's technical terms it contains. The score is a guide, not a target: it is not a real ATS, and a CV stuffed to reach 100 loses the human reader. The required terms the candidate really has should be there; the rest may stay missing and are reported as gaps.

## Changing a rule

Change a rule on the interface's rules screen, which edits this file directly. Limits and banned wording have their own form there and exist only in `user/cv_checks.json`.
