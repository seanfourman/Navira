import { describe, expect, test } from "bun:test";
import { shortTitle, tidyTitle } from "./ui/job-title";

describe("a job's title, cleaned", () => {
  test("reference numbers, entities and emoji go, a year stays", () => {
    expect(tidyTitle("Cloud Infrastructure & DevOps Developer (1007095)")).toBe("Cloud Infrastructure & DevOps Developer");
    expect(tidyTitle("22026 - Junior Manual system tester")).toBe("Junior Manual System Tester");
    expect(tidyTitle("Junior QA Tester - 244149")).toBe("Junior QA Tester");
    expect(tidyTitle("מהנדס /ת DevOps (LG8961)")).toBe("מהנדס/ת DevOps");
    expect(tidyTitle("בודק/ת תוכנה רמה ב&rsquo;")).toBe("בודק/ת תוכנה רמה ב'");
    expect(tidyTitle("🚀 דרוש/ה בודק\\ת תוכנה (Senior QA)")).toBe("דרוש/ה בודק/ת תוכנה (Senior QA)");
    expect(tidyTitle("Software Development Engineer - 2027")).toBe("Software Development Engineer - 2027");
    expect(tidyTitle("Software Engineer - O365")).toBe("Software Engineer - O365");
  });

  test("the case put right, names in capitals kept", () => {
    expect(tidyTitle("Junior software engineer")).toBe("Junior Software Engineer");
    expect(tidyTitle("FULL STACK DEVELOPER")).toBe("Full Stack Developer");
    expect(tidyTitle("data Engineer / data Developer")).toBe("Data Engineer / Data Developer");
    expect(tidyTitle("Devops engineer")).toBe("DevOps Engineer");
    expect(tidyTitle("Data Science INTERN")).toBe("Data Science Intern");
    expect(tidyTitle("Senior AI Engineer (Cortex XSOAR/XSIAM)")).toBe("Senior AI Engineer (Cortex XSOAR/XSIAM)");
    expect(tidyTitle("Software Enginer / Cloud Engineer / Systems Developer")).toBe("Software Engineer / Cloud Engineer / Systems Developer");
    expect(tidyTitle("Senior .NET / Full Stack Developer")).toBe("Senior .NET / Full Stack Developer");
    expect(tidyTitle("PCIe Validation Engineer, SPIV team")).toBe("PCIe Validation Engineer, SPIV Team");
    expect(tidyTitle("We really appreciate it")).toBe("We Really Appreciate It");
  });

  test("the spacing put right", () => {
    expect(tidyTitle("מפתח /ת Full Stack Junior - Node.js ו- React")).toBe("מפתח/ת Full Stack Junior - Node.js ו-React");
    expect(tidyTitle("דרוש /ה בודק /ת תוכנה ( QA ) למשרד")).toBe("דרוש/ה בודק/ת תוכנה (QA) למשרד");
    expect(tidyTitle("מפתח /ת PL /SQL")).toBe("מפתח/ת PL/SQL");
    expect(tidyTitle("מהנדס /ת DevOpsמנוסה")).toBe("מהנדס/ת DevOps מנוסה");
    expect(tidyTitle("Algorithm R&D Engineer- Insignito")).toBe("Algorithm R&D Engineer - Insignito");
    expect(tidyTitle("Junior Design Engineer m/f/d")).toBe("Junior Design Engineer");
  });
});

describe("a job's title, short, for a list", () => {
  test("the stack, the requirement and the pitch after the role go", () => {
    expect(shortTitle("AI Engineer (Junior- Mid-Level) | Python, LLMs, RAG & AI Agents | Production Experience Required")).toBe("AI Engineer (Junior-Mid-Level)");
    expect(shortTitle("Junior Developer and Data Analyst – SAP HANA Cloud Control Plane – Cost Optimization & TCO")).toBe("Junior Developer and Data Analyst");
    expect(shortTitle("Junior Software Engineer (1-2 years of experience)")).toBe("Junior Software Engineer");
    expect(shortTitle("🚀 We Are Hiring: Junior Data Quality Analyst! #6867")).toBe("Junior Data Quality Analyst");
    expect(shortTitle("Senior Backend Engineer at a cybersecurity startup based in Tel Aviv")).toBe("Senior Backend Engineer");
  });

  test("the town and the employer go", () => {
    expect(shortTitle("FPGA Engineer - Hod HaSharon")).toBe("FPGA Engineer");
    expect(shortTitle("בודק/ת תוכנה (QA) -ירושלים")).toBe("בודק/ת תוכנה (QA)");
    expect(shortTitle("Machine Learning Engineer | Ramat Gan")).toBe("Machine Learning Engineer");
    expect(shortTitle("Junior Software Engineer - Entry Level Career Path (Haifa & Northern Israel)")).toBe("Junior Software Engineer - Entry Level Career Path");
    expect(shortTitle("MATRIX - מהנדס/ת מערכת תוכנה", { company: "Matrix" })).toBe("מהנדס/ת מערכת תוכנה");
  });

  test("Hebrew openings and endings that are not the role go", () => {
    expect(shortTitle("לחברה ביטחונית מובילה בשפלה דרוש /ה מהנדס /ת בדיקות ואינטגרציה. (SK 26744)")).toBe("מהנדס/ת בדיקות ואינטגרציה");
    expect(shortTitle("ONE מגייסת מפתח/ת תוכנה לארגון ביטחוני ביבנה סיווג רמה 3 בתוקף!")).toBe("מפתח/ת תוכנה");
    expect(shortTitle("לחברה ביטחונית בירושלים, מפתח /ת אוטומציה")).toBe("מפתח/ת אוטומציה");
    expect(shortTitle("DevOps Engineer עם סיווג ביטחוני רמה 1 לארגון מוביל באזור המרכז")).toBe("DevOps Engineer");
    expect(shortTitle("דרוש/ה מפתח/ת Fullstack (לפחות 3 שנות ניסיון)")).toBe("מפתח/ת Fullstack");
  });

  test("what kind of position it is stays", () => {
    expect(shortTitle("Junior Automation and Frontend Developer - Maternity Leave Replacement (6 months)")).toBe("Junior Automation and Frontend Developer - Maternity Leave Replacement");
    expect(shortTitle("Technical Support Engineer – Student Position")).toBe("Technical Support Engineer - Student Position");
    expect(shortTitle("FULL STACK DEVELOPER - Entry level - 241437")).toBe("Full Stack Developer - Entry Level");
  });

  test("a dash inside brackets does not cut, and a clean title stays as it is", () => {
    expect(shortTitle("Senior Staff C++ Engineer (Endpoint Privilege Manager - Idira)")).toBe("Senior Staff C++ Engineer (Endpoint Privilege Manager - Idira)");
    expect(shortTitle("Algorithm Developer - Computer Vision & Image Processing")).toBe("Algorithm Developer - Computer Vision & Image Processing");
    expect(shortTitle("Junior Software Engineer")).toBe("Junior Software Engineer");
    expect(shortTitle("מהנדס/ת תוכנה")).toBe("מהנדס/ת תוכנה");
    expect(shortTitle("")).toBe("");
  });
});
