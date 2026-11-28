import { describe, expect, test } from "bun:test";
import { unnamed } from "./ui/employer";

describe("a job that doesn't name its employer", () => {
  test("what boards put in its place", () => {
    for (const name of ["- חסוי -", "חסוי", "חברה דיסקרטית", "Confidential Careers", "לא צוין", "", "  ", "-", undefined, null]) expect(unnamed(name)).toBe(true);
  });
  test("what the search wrote down in place of a name", () => {
    for (const name of [
      "Employer not named - Active Directory security and recovery software company, raised $40M (Gotfriends 127285)",
      "Log-On Software (client not named)",
      "Jobify360 (employer not named)",
      "Stealth SU",
      "Unknown",
    ]) expect(unnamed(name)).toBe(true);
  });
  test("a named employer stays named", () => {
    for (const name of ["Earnix", "Google", "Snappy", "אדון אופטיקס", "Nervio", "WOBI", "Unknown Labs", "Stealthwatch"]) expect(unnamed(name)).toBe(false);
  });
});
