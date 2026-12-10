import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { getEatDayStartUtc, processMorningStationReminders } from "@/services/morningReminderService";
import { GET } from "@/app/api/cron/morning-reminders/route";

const mockFindManyStations = vi.fn();
const mockFindManyActivity = vi.fn();
const mockCreateActivity = vi.fn();

vi.mock("@/lib/db", () => ({
  getDb: () => ({
    station: { findMany: mockFindManyStations },
    activityLog: { findMany: mockFindManyActivity, create: mockCreateActivity },
  }),
}));

vi.mock("@/lib/env", () => ({
  getEnv: () => ({
    DATABASE_URL: "postgresql://mock:mock@localhost:5432/mock",
    TELEGRAM_BOT_TOKEN: "123456:TEST-TOKEN",
    TELEGRAM_BOT_USERNAME: "taf_fuel_bot",
    TELEGRAM_WEBHOOK_SECRET: "secret-webhook-key-123456",
    NEXT_PUBLIC_APP_URL: "https://taf.example.com",
    SESSION_SECRET: "secret-for-testing-at-least-32-chars-long",
    INIT_DATA_MAX_AGE_SECONDS: 86400,
    SESSION_TTL_SECONDS: 43200,
  }),
}));

const mockFetch = vi.fn();
global.fetch = mockFetch;

describe("Morning Station Reminders (Ethiopian Time UTC+3)", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    process.env.TELEGRAM_BOT_TOKEN = "123456:TEST-TOKEN";
    process.env.NEXT_PUBLIC_APP_URL = "https://taf.example.com";
    delete process.env.CRON_SECRET;
  });

  it("computes Ethiopian calendar day start (00:00 EAT = 21:00 UTC previous day)", () => {
    // 2026-12-10 06:00 EAT
    const morningUtc = new Date("2026-12-10T03:00:00.000Z");
    expect(getEatDayStartUtc(morningUtc).toISOString()).toBe("2026-12-09T21:00:00.000Z");

    // 2026-12-11 01:00 EAT (already next day in Ethiopia, still Dec 10 in UTC)
    const lateUtc = new Date("2026-12-10T22:00:00.000Z");
    expect(getEatDayStartUtc(lateUtc).toISOString()).toBe("2026-12-10T21:00:00.000Z");
  });

  it("sends reminders to all assigned BRANCH_ADMIN and OPERATIONS_ADMIN users, skipping SUPER_ADMIN and inactive users", async () => {
    mockFindManyStations.mockResolvedValue([
      {
        id: "st-1",
        branchName: "Energies 110 | Toll-Road",
        admins: [
          {
            user: {
              id: "u-super",
              telegramUserId: 2074368152n,
              firstName: "Eazy-E",
              preferredLocale: "en",
              role: "SUPER_ADMIN",
              isActive: true,
            },
          },
          {
            user: {
              id: "u-branch-1",
              telegramUserId: 7948482785n,
              firstName: "Tomas",
              preferredLocale: "en",
              role: "BRANCH_ADMIN",
              isActive: true,
            },
          },
          {
            user: {
              id: "u-ops-1",
              telegramUserId: 8803658402n,
              firstName: "Eyob",
              preferredLocale: "am",
              role: "OPERATIONS_ADMIN",
              isActive: true,
            },
          },
        ],
      },
      {
        id: "st-2",
        branchName: "Energies | 02 Burayu 1",
        admins: [
          {
            user: {
              id: "u-inactive",
              telegramUserId: 737068696827n,
              firstName: "Inactive",
              preferredLocale: "en",
              role: "BRANCH_ADMIN",
              isActive: false,
            },
          },
        ],
      },
    ]);
    mockFindManyActivity.mockResolvedValue([]);
    mockCreateActivity.mockResolvedValue({});
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, result: { message_id: 42 } }),
      text: async () => JSON.stringify({ ok: true }),
    });

    const result = await processMorningStationReminders({
      now: new Date("2026-12-10T03:00:00.000Z"),
    });

    expect(result).toEqual({
      checkedStations: 2,
      eligibleAdmins: 2,
      remindersSent: 2,
      skippedAlreadySent: 0,
      blocked: 0,
      failed: 0,
      eatDate: "2026-12-10",
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);

    const payload1 = JSON.parse(mockFetch.mock.calls[0]![1].body);
    expect(payload1.chat_id).toBe("7948482785");
    expect(payload1.text).toContain("Good morning Tomas");
    expect(payload1.text).toContain("TAF Energies 110 | Toll-Road");
    expect(payload1.reply_markup.inline_keyboard[0][0].web_app.url).toBe(
      "https://taf.example.com/branch?stationId=st-1",
    );

    const payload2 = JSON.parse(mockFetch.mock.calls[1]![1].body);
    expect(payload2.chat_id).toBe("8803658402");
    expect(payload2.text).toContain("እንደምን አደሩ Eyob");
    expect(payload2.reply_markup.inline_keyboard[0][0].web_app.url).toBe(
      "https://taf.example.com/branch?stationId=st-1",
    );
  });

  it("deduplicates reminders sent on the same Ethiopian day unless force is true", async () => {
    mockFindManyStations.mockResolvedValue([
      {
        id: "st-1",
        branchName: "Toll-Road",
        admins: [
          {
            user: {
              id: "u-1",
              telegramUserId: 7948482785n,
              firstName: "Tomas",
              preferredLocale: "en",
              role: "BRANCH_ADMIN",
              isActive: true,
            },
          },
        ],
      },
    ]);
    mockFindManyActivity.mockResolvedValue([{ stationId: "st-1", actorUserId: "u-1" }]);
    mockCreateActivity.mockResolvedValue({});
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, result: { message_id: 1 } }),
      text: async () => JSON.stringify({ ok: true }),
    });

    const skipped = await processMorningStationReminders({
      now: new Date("2026-12-10T03:00:00.000Z"),
    });
    expect(skipped.skippedAlreadySent).toBe(1);
    expect(skipped.remindersSent).toBe(0);
    expect(mockFetch).not.toHaveBeenCalled();

    const forced = await processMorningStationReminders({
      now: new Date("2026-12-10T03:00:00.000Z"),
      force: true,
    });
    expect(forced.remindersSent).toBe(1);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("continues notifying remaining admins when one user blocked the bot", async () => {
    mockFindManyStations.mockResolvedValue([
      {
        id: "st-1",
        branchName: "Toll-Road",
        admins: [
          {
            user: {
              id: "u-blocked",
              telegramUserId: 111n,
              firstName: "Blocked",
              preferredLocale: "en",
              role: "BRANCH_ADMIN",
              isActive: true,
            },
          },
          {
            user: {
              id: "u-ok",
              telegramUserId: 222n,
              firstName: "Working",
              preferredLocale: "en",
              role: "BRANCH_ADMIN",
              isActive: true,
            },
          },
        ],
      },
    ]);
    mockFindManyActivity.mockResolvedValue([]);
    mockCreateActivity.mockResolvedValue({});
    mockFetch
      .mockResolvedValueOnce({
        ok: false,
        status: 403,
        text: async () => JSON.stringify({ description: "Forbidden: bot was blocked by the user" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ok: true, result: { message_id: 2 } }),
        text: async () => JSON.stringify({ ok: true }),
      });

    const result = await processMorningStationReminders({
      now: new Date("2026-12-10T03:00:00.000Z"),
    });

    expect(result.blocked).toBe(1);
    expect(result.remindersSent).toBe(1);
    expect(mockCreateActivity).toHaveBeenCalledTimes(1);
  });

  it("enforces CRON_SECRET on GET /api/cron/morning-reminders", async () => {
    process.env.CRON_SECRET = "my-cron-secret";
    mockFindManyStations.mockResolvedValue([]);
    mockFindManyActivity.mockResolvedValue([]);

    const unauthReq = new NextRequest("http://localhost:3000/api/cron/morning-reminders");
    const unauthRes = await GET(unauthReq);
    expect(unauthRes.status).toBe(401);

    const authReq = new NextRequest("http://localhost:3000/api/cron/morning-reminders", {
      headers: { authorization: "Bearer my-cron-secret" },
    });
    const authRes = await GET(authReq);
    expect(authRes.status).toBe(200);
  });
});
