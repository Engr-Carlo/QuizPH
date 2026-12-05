import { randomUUID } from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const ENABLED = process.env.COMPUTE_LOGGING === "true";
const BATCH_SIZE = Math.max(1, Number(process.env.COMPUTE_LOG_BATCH_SIZE) || 25);
const FLUSH_INTERVAL_MS = Math.max(
  5_000,
  Number(process.env.COMPUTE_LOG_FLUSH_MS) || 30_000,
);

interface RouteAggregate {
  date: string;
  route: string;
  category: string;
  count: number;
  totalMs: number;
  peakMs: number;
}

interface UserAggregate {
  date: string;
  route: string;
  userId: string;
  count: number;
}

let pendingRoutes = new Map<string, RouteAggregate>();
let pendingUsers = new Map<string, UserAggregate>();
let pendingCount = 0;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushPromise: Promise<void> | null = null;

function restoreRoutes(routes: RouteAggregate[]) {
  for (const route of routes) {
    const key = `${route.date}\0${route.route}`;
    const current = pendingRoutes.get(key);
    pendingRoutes.set(key, current
      ? {
          ...current,
          count: current.count + route.count,
          totalMs: current.totalMs + route.totalMs,
          peakMs: Math.max(current.peakMs, route.peakMs),
        }
      : route);
    pendingCount += route.count;
  }
}

function restoreUsers(users: UserAggregate[]) {
  for (const user of users) {
    const key = `${user.date}\0${user.route}\0${user.userId}`;
    const current = pendingUsers.get(key);
    pendingUsers.set(key, current
      ? { ...current, count: current.count + user.count }
      : user);
  }
}

async function writeBatch(routes: RouteAggregate[], users: UserAggregate[]) {
  const routeValues = routes.map((route) => Prisma.sql`
    (${randomUUID()}, ${route.date}, ${route.route}, ${route.category},
     ${route.count}, ${route.totalMs}, ${route.peakMs})
  `);
  const statements = [
    prisma.$executeRaw(Prisma.sql`
      INSERT INTO "RouteLog" (
        "id", "date", "route", "category", "count", "totalMs", "peakMs"
      )
      VALUES ${Prisma.join(routeValues)}
      ON CONFLICT ("date", "route") DO UPDATE SET
        "count" = "RouteLog"."count" + EXCLUDED."count",
        "totalMs" = "RouteLog"."totalMs" + EXCLUDED."totalMs",
        "peakMs" = GREATEST("RouteLog"."peakMs", EXCLUDED."peakMs")
    `),
  ];

  if (users.length > 0) {
    const userValues = users.map((user) => Prisma.sql`
      (${randomUUID()}, ${user.date}, ${user.route}, ${user.userId}, ${user.count})
    `);
    statements.push(
      prisma.$executeRaw(Prisma.sql`
        INSERT INTO "RouteLogUser" ("id", "date", "route", "userId", "count")
        SELECT
          input."id",
          input."date",
          input."route",
          input."userId",
          input."count"
        FROM (
          VALUES ${Prisma.join(userValues)}
        ) AS input("id", "date", "route", "userId", "count")
        INNER JOIN "User" AS user_record
          ON user_record."id" = input."userId"
        ON CONFLICT ("date", "route", "userId") DO UPDATE SET
          "count" = "RouteLogUser"."count" + EXCLUDED."count"
      `),
    );
  }

  await prisma.$transaction(statements);
}

export async function flushComputeLogs(): Promise<void> {
  if (flushPromise) return flushPromise;
  if (!ENABLED || pendingRoutes.size === 0) return;

  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }

  const routes = [...pendingRoutes.values()];
  const users = [...pendingUsers.values()];
  pendingRoutes = new Map();
  pendingUsers = new Map();
  pendingCount = 0;

  flushPromise = writeBatch(routes, users)
    .catch((error) => {
      restoreRoutes(routes);
      restoreUsers(users);
      console.error("Failed to flush compute logs", error);
    })
    .finally(() => {
      flushPromise = null;
      if (pendingCount >= BATCH_SIZE || pendingRoutes.size > 0) {
        flushTimer = setTimeout(() => void flushComputeLogs(), FLUSH_INTERVAL_MS);
        flushTimer.unref?.();
      }
    });

  return flushPromise;
}

function scheduleFlush() {
  if (flushTimer || flushPromise) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushComputeLogs();
  }, FLUSH_INTERVAL_MS);
  flushTimer.unref?.();
}

/**
 * Records request timing in memory and flushes aggregate rows in batches.
 * Awaiting this function is intentionally cheap so logging does not delay routes.
 */
export async function logCompute(
  route: string,
  category: string,
  durationMs: number,
  userId?: string,
): Promise<void> {
  if (!ENABLED) return;

  const date = new Date().toISOString().slice(0, 10);
  const ms = Math.max(0, Math.round(durationMs));
  const routeKey = `${date}\0${route}`;
  const currentRoute = pendingRoutes.get(routeKey);
  pendingRoutes.set(routeKey, currentRoute
    ? {
        ...currentRoute,
        count: currentRoute.count + 1,
        totalMs: currentRoute.totalMs + ms,
        peakMs: Math.max(currentRoute.peakMs, ms),
      }
    : { date, route, category, count: 1, totalMs: ms, peakMs: ms });
  pendingCount += 1;

  if (userId) {
    const userKey = `${date}\0${route}\0${userId}`;
    const currentUser = pendingUsers.get(userKey);
    pendingUsers.set(userKey, currentUser
      ? { ...currentUser, count: currentUser.count + 1 }
      : { date, route, userId, count: 1 });
  }

  if (pendingCount >= BATCH_SIZE) {
    void flushComputeLogs();
  } else {
    scheduleFlush();
  }
}
