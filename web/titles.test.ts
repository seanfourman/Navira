import { describe, expect, test } from "bun:test";
import { tidyTitleText } from "./titles";

describe("a conversation's title from the AI, tidied", () => {
  test("one line, without quotes, a label or a full stop", () => {
    expect(tidyTitleText('"בדיקת דף הקריירה של Bluevine".\nmore')).toBe("בדיקת דף הקריירה של Bluevine");
    expect(tidyTitleText("Title: Preparing for the Nimbus interview")).toBe("Preparing for the Nimbus interview");
    expect(tidyTitleText("\n\n  כותרת: הכנה לראיון  \n")).toBe("הכנה לראיון");
  });
  test("no dashes of any kind between words", () => {
    expect(tidyTitleText("Bluevine — careers page")).toBe("Bluevine careers page");
    expect(tidyTitleText("קורות חיים ־ Backend")).toBe("קורות חיים Backend");
    expect(tidyTitleText("Backend - Nimbus Labs")).toBe("Backend Nimbus Labs");
  });
  test("not too long for the list, and empty when there is nothing", () => {
    expect(tidyTitleText("word ".repeat(40)).length).toBeLessThanOrEqual(60);
    expect(tidyTitleText("")).toBe("");
  });
});
