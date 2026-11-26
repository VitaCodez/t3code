import { beforeAll, describe, expect, it } from "@effect/vitest";
import { GTProvider, initializeGT } from "gt-react";
import { renderToStaticMarkup } from "react-dom/server";
import type { AntigravityQuotaSummary } from "@t3tools/contracts";

import { AntigravityQuotaSection, CircularQuotaGauge } from "./AntigravityQuotaSection.tsx";

beforeAll(() => {
  initializeGT({ defaultLocale: "en", locales: ["en"] });
});

const MOCK_NOW_MS = Date.parse("2026-09-01T12:00:00Z");

const mockQuota: AntigravityQuotaSummary = {
  fetchedAt: "2026-09-01T12:00:00Z",
  groups: [
    {
      name: "Gemini Models",
      description: "Models within this group: Gemini Flash, Gemini Pro",
      buckets: [
        {
          id: "gemini-weekly",
          name: "Weekly Limit Remaining",
          window: "weekly",
          remainingFraction: 0.94,
          resetTime: new Date(MOCK_NOW_MS + 48 * 3600 * 1000).toISOString(),
        },
        {
          id: "gemini-5h",
          name: "Five Hour Limit Remaining",
          window: "5h",
          remainingFraction: 0.82,
          resetTime: new Date(MOCK_NOW_MS + 4 * 3600 * 1000).toISOString(),
        },
      ],
    },
    {
      name: "Claude and GPT models",
      description: "Models within this group: Claude Opus, Claude Sonnet, GPT-OSS",
      buckets: [
        {
          id: "3p-weekly",
          name: "Weekly Limit Remaining",
          window: "weekly",
          remainingFraction: 1.0,
          resetTime: new Date(MOCK_NOW_MS + 7 * 24 * 3600 * 1000).toISOString(),
        },
      ],
    },
  ],
};

describe("AntigravityQuotaSection", () => {
  it("renders empty string when quota is missing or empty", () => {
    expect(
      renderToStaticMarkup(
        <GTProvider locale="en" translations={{}}>
          <AntigravityQuotaSection quota={null} />
        </GTProvider>,
      ),
    ).toBe("");
    expect(
      renderToStaticMarkup(
        <GTProvider locale="en" translations={{}}>
          <AntigravityQuotaSection quota={{ fetchedAt: "", groups: [] }} />
        </GTProvider>,
      ),
    ).toBe("");
  });

  it("renders quota groups and circular gauge percentages", () => {
    const html = renderToStaticMarkup(
      <GTProvider locale="en" translations={{}}>
        <AntigravityQuotaSection quota={mockQuota} />
      </GTProvider>,
    );

    expect(html).toContain("Antigravity Quotas &amp; Limits");
    expect(html).toContain("Gemini Models");
    expect(html).toContain("Claude and GPT models");
    expect(html).toContain("94%");
    expect(html).toContain("82%");
    expect(html).toContain("100%");
  });

  it("renders single circular gauge correctly", () => {
    const html = renderToStaticMarkup(
      <GTProvider locale="en" translations={{}}>
        <CircularQuotaGauge
          bucket={{
            id: "test",
            name: "Test Bucket",
            window: "5h",
            remainingFraction: 0.75,
            resetTime: new Date(MOCK_NOW_MS + 2 * 3600 * 1000).toISOString(),
          }}
        />
      </GTProvider>,
    );

    expect(html).toContain("75%");
    expect(html).toContain("Test Bucket");
  });
});
