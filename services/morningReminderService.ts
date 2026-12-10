import { getDb } from "@/lib/db";
import { getEnv } from "@/lib/env";
import {
  sendTelegramMessage,
  TelegramBlockedError,
  TelegramRateLimitError,
} from "@/lib/telegram/bot";

const EAT_OFFSET_MS = 3 * 60 * 60 * 1000;
const ELIGIBLE_ADMIN_ROLES = new Set(["BRANCH_ADMIN", "OPERATIONS_ADMIN"]);
const TARGET_DELAY_MS = 40;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Returns the UTC timestamp corresponding to 00:00:00 in Ethiopian Time (EAT, UTC+3)
 * for the Ethiopian calendar day containing `now`.
 */
export function getEatDayStartUtc(now: Date): Date {
  const eatNow = new Date(now.getTime() + EAT_OFFSET_MS);
  const eatMidnightUtcMs = Date.UTC(
    eatNow.getUTCFullYear(),
    eatNow.getUTCMonth(),
    eatNow.getUTCDate(),
    0,
    0,
    0,
    0,
  );
  return new Date(eatMidnightUtcMs - EAT_OFFSET_MS);
}

export interface MorningReminderResult {
  checkedStations: number;
  eligibleAdmins: number;
  remindersSent: number;
  skippedAlreadySent: number;
  blocked: number;
  failed: number;
  eatDate: string;
}

export async function processMorningStationReminders(options?: {
  botToken?: string;
  appUrl?: string;
  now?: Date;
  force?: boolean;
}): Promise<MorningReminderResult> {
  const db = getDb();
  const env = getEnv();
  const botToken = options?.botToken ?? process.env.TELEGRAM_BOT_TOKEN ?? env.TELEGRAM_BOT_TOKEN;
  const rawUrl =
    options?.appUrl ??
    process.env.TELEGRAM_MINI_APP_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    env.NEXT_PUBLIC_APP_URL;
  const appUrl = (
    rawUrl && !rawUrl.includes("localhost") && !rawUrl.includes("127.0.0.1")
      ? rawUrl
      : "https://taf-fuel-station-fuel-locator.vercel.app"
  ).replace(/\/$/, "");

  const now = options?.now ?? new Date();
  const eatDayStart = getEatDayStartUtc(now);
  const eatDate = new Date(now.getTime() + EAT_OFFSET_MS).toISOString().slice(0, 10);

  const stations = await db.station.findMany({
    where: { isActive: true },
    orderBy: { branchName: "asc" },
    include: {
      admins: {
        include: {
          user: {
            select: {
              id: true,
              telegramUserId: true,
              firstName: true,
              preferredLocale: true,
              role: true,
              isActive: true,
            },
          },
        },
      },
    },
  });

  // Fetch already-sent reminders for today (Ethiopian time) in one query
  const sentTodayLogs = options?.force
    ? []
    : await db.activityLog.findMany({
        where: {
          action: "MORNING_REMINDER_SENT",
          createdAt: { gte: eatDayStart },
        },
        select: {
          stationId: true,
          actorUserId: true,
        },
      });

  const sentSet = new Set(
    sentTodayLogs.map((l) => `${l.stationId ?? ""}:${l.actorUserId ?? ""}`),
  );

  let eligibleAdmins = 0;
  let remindersSent = 0;
  let skippedAlreadySent = 0;
  let blocked = 0;
  let failed = 0;

  for (const station of stations) {
    for (const assignment of station.admins) {
      const admin = assignment.user;
      if (!admin || !admin.isActive) continue;
      if (!ELIGIBLE_ADMIN_ROLES.has(admin.role)) continue;
      if (!admin.telegramUserId) continue;

      eligibleAdmins++;

      const dedupeKey = `${station.id}:${admin.id}`;
      if (!options?.force && sentSet.has(dedupeKey)) {
        skippedAlreadySent++;
        continue;
      }

      if (!botToken) {
        failed++;
        continue;
      }

      const isAmharic = admin.preferredLocale === "am";
      const text = isAmharic
        ? `🌅 እንደምን አደሩ ${admin.firstName}!\n\nየTAF ${station.branchName} ማደያ የዛሬውን የነዳጅ ሁኔታ (ቤንዚን / ናፍጣ) ለማዘመን ጊዜው አሁን ነው።\n\nእባክዎ ከታች ያለውን ቁልፍ በመጫን የማደያዎን ወቅታዊ ሁኔታ ያዘምኑ ወይም "Still accurate ✓" ብለው ያረጋግጡ።`
        : `🌅 Good morning ${admin.firstName}!\n\nPlease update today's fuel availability (Benzine / Diesel) and station status for TAF ${station.branchName}.\n\nTap the button below to open your assigned branch portal and update or confirm "Still accurate ✓":`;

      const replyMarkup = {
        inline_keyboard: [
          [
            {
              text: isAmharic
                ? `⚡ የTAF ${station.branchName} ሁኔታ አዘምን`
                : `⚡ Update TAF ${station.branchName}`,
              web_app: { url: `${appUrl}/branch?stationId=${station.id}` },
            },
          ],
        ],
      };

      try {
        await sendTelegramMessage(botToken, admin.telegramUserId.toString(), text, {
          replyMarkup,
        });

        await db.activityLog.create({
          data: {
            stationId: station.id,
            actorUserId: admin.id,
            action: "MORNING_REMINDER_SENT",
            entity: "station",
            newValue: {
              branchName: station.branchName,
              adminName: admin.firstName,
              telegramUserId: admin.telegramUserId.toString(),
              eatDate,
              sentAt: now.toISOString(),
            },
          },
        });

        sentSet.add(dedupeKey);
        remindersSent++;
      } catch (err: unknown) {
        if (err instanceof TelegramBlockedError) {
          blocked++;
        } else if (err instanceof TelegramRateLimitError) {
          failed++;
          await sleep(Math.min(err.retryAfterSeconds * 1000, 2000));
        } else {
          failed++;
        }
        console.error(
          `[morning-reminder] Failed to notify ${admin.firstName} (${admin.telegramUserId.toString()}) for ${station.branchName}:`,
          err,
        );
      }

      await sleep(TARGET_DELAY_MS);
    }
  }

  return {
    checkedStations: stations.length,
    eligibleAdmins,
    remindersSent,
    skippedAlreadySent,
    blocked,
    failed,
    eatDate,
  };
}
