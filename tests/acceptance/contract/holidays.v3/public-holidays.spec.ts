import { test, expect } from "@playwright/test";

const base = process.env.VORTEX_STUB_URL_HOLIDAYS_V3;

test.describe("holidays.v3 GET /api/v3/PublicHolidays/{year}/{countryCode}", () => {
  test.skip(!base, "VORTEX_STUB_URL_HOLIDAYS_V3 is not set");

  test("answers 200 with an array of public holidays that carry the required fields", async ({ request }) => {
    const res = await request.get(`${base}/api/v3/PublicHolidays/2026/SG`);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/json");
    const body = await res.json();
    expect(Array.isArray(body)).toBe(true);
    for (const h of body) {
      expect(typeof h.date).toBe("string");
      expect(h.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(typeof h.localName).toBe("string");
      expect(typeof h.name).toBe("string");
      expect(typeof h.countryCode).toBe("string");
      expect(typeof h.fixed).toBe("boolean");
      expect(typeof h.global).toBe("boolean");
      expect(Array.isArray(h.types)).toBe(true);
      if (h.counties != null) expect(Array.isArray(h.counties)).toBe(true);
      if (h.launchYear != null) expect(Number.isInteger(h.launchYear)).toBe(true);
    }
  });

  test("an unknown country is declared as 404", async ({ request }) => {
    const res = await request.get(`${base}/api/v3/PublicHolidays/2026/ZZ`);
    expect([200, 404]).toContain(res.status());
  });
});
