import { describe, expect, test } from "bun:test";
import { placeName, placeShown } from "./ui/places";

describe("a job's place, by one name in the page's language", () => {
  test("the same town written many ways is one name", () => {
    for (const l of ["tel aviv", "Tel Aviv-Yafo, Tel Aviv District, Israel", "תל אביב יפו", "Tel-Aviv, IL", "Israel - Tel Aviv", "Tel Aviv Office", "Tel Aviv (hybrid)", "ת\"א והמרכז"]) {
      expect(placeShown(l, "he")).toBe("תל אביב");
      expect(placeShown(l, "en")).toBe("Tel Aviv");
    }
    expect(placeShown("Ra'anana", "he")).toBe("רעננה");
    expect(placeShown("Yokneam Ilit, North District, Israel", "en")).toBe("Yokneam");
    expect(placeShown("Petach Tikva, Israel", "en")).toBe("Petah Tikva");
    expect(placeShown("Rishon LeTsiyon, Israel", "he")).toBe("ראשון לציון");
    expect(placeShown("קרית גת", "he")).toBe("קריית גת");
    expect(placeShown("Kiryat-Gat", "en")).toBe("Kiryat Gat");
  });

  test("regions, the country and how the work is done", () => {
    expect(placeShown("Center District, Israel", "he")).toBe("מרכז");
    expect(placeShown("אזור השרון", "en")).toBe("Sharon");
    expect(placeShown("מרכז, שרון, השפלה", "he")).toBe("מרכז, השרון, השפלה");
    expect(placeShown("Israel", "he")).toBe("ישראל");
    expect(placeShown("Rehovot,ISR", "he")).toBe("רחובות");
    expect(placeShown("Remote", "he")).toBe("מרחוק");
    expect(placeShown("2 Locations", "en")).toBe("Several places");
    expect(placeShown("Tel Aviv District, Israel (hybrid)", "en")).toBe("Tel Aviv");
  });

  test("several towns, each once", () => {
    expect(placeShown("Tel Aviv/ Netanya, Israel", "he")).toBe("תל אביב, נתניה");
    expect(placeShown("Herzeliya, Herzliya, Israel", "en")).toBe("Herzliya");
    expect(placeShown("Tel Aviv and Center", "en")).toBe("Tel Aviv, Center");
    expect(placeShown("HQ, Petah Tikva, Israel", "he")).toBe("פתח תקווה");
  });

  test("a place the list does not know keeps its name, given capitals if typed all small", () => {
    expect(placeName("Glilot", "he")).toBe("Glilot");
    expect(placeName("migdal tefen", "en")).toBe("Migdal Tefen");
    expect(placeName("עמק חפר", "en")).toBe("עמק חפר");
    expect(placeShown("", "he")).toBe("");
    expect(placeShown("unknown", "he")).toBe("");
  });
});
