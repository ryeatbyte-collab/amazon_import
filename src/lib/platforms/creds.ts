import { db } from "@/lib/db";
import { settings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import type { NaverCreds } from "./naver";
import type { CoupangCreds } from "./coupang";

const NAVER_KEYS = ["clientId", "clientSecret", "csPhone", "categoryId"] as const;
const COUPANG_KEYS = ["accessKey", "secretKey", "vendorId", "outboundShippingPlaceCode"] as const;

export async function getNaverCreds(): Promise<NaverCreds> {
  const row = (await db.select().from(settings).where(eq(settings.platform, "naver"))).at(0);
  const cfg = row?.config ?? {};
  return {
    clientId: cfg.clientId || process.env.NAVER_CLIENT_ID,
    clientSecret: cfg.clientSecret || process.env.NAVER_CLIENT_SECRET,
    csPhone: cfg.csPhone || process.env.NAVER_CS_PHONE,
    categoryId: cfg.categoryId,
  };
}

export async function getCoupangCreds(): Promise<CoupangCreds> {
  const row = (await db.select().from(settings).where(eq(settings.platform, "coupang"))).at(0);
  const cfg = row?.config ?? {};
  return {
    accessKey: cfg.accessKey || process.env.COUPANG_ACCESS_KEY,
    secretKey: cfg.secretKey || process.env.COUPANG_SECRET_KEY,
    vendorId: cfg.vendorId || process.env.COUPANG_VENDOR_ID,
    outboundShippingPlaceCode: cfg.outboundShippingPlaceCode,
  };
}

export type ConnectionStatus = {
  connected: boolean;
  source: "db" | "env" | "none";
  fields: { key: string; set: boolean; preview: string | null }[];
};

export async function getNaverStatus(): Promise<ConnectionStatus> {
  const row = (await db.select().from(settings).where(eq(settings.platform, "naver"))).at(0);
  const dbCfg = row?.config ?? {};
  const envCfg: Record<string, string | undefined> = {
    clientId: process.env.NAVER_CLIENT_ID,
    clientSecret: process.env.NAVER_CLIENT_SECRET,
    csPhone: process.env.NAVER_CS_PHONE,
    categoryId: undefined,
  };
  return buildStatus(NAVER_KEYS as readonly string[], dbCfg, envCfg, ["clientId", "clientSecret"]);
}

export async function getCoupangStatus(): Promise<ConnectionStatus> {
  const row = (await db.select().from(settings).where(eq(settings.platform, "coupang"))).at(0);
  const dbCfg = row?.config ?? {};
  const envCfg: Record<string, string | undefined> = {
    accessKey: process.env.COUPANG_ACCESS_KEY,
    secretKey: process.env.COUPANG_SECRET_KEY,
    vendorId: process.env.COUPANG_VENDOR_ID,
    outboundShippingPlaceCode: undefined,
  };
  return buildStatus(COUPANG_KEYS as readonly string[], dbCfg, envCfg, ["accessKey", "secretKey", "vendorId"]);
}

function buildStatus(
  allKeys: readonly string[],
  dbCfg: Record<string, string>,
  envCfg: Record<string, string | undefined>,
  required: string[],
): ConnectionStatus {
  const fields = allKeys.map((key) => {
    const dbVal = dbCfg[key];
    const envVal = envCfg[key];
    const value = dbVal || envVal;
    return { key, set: Boolean(value), preview: value ? maskValue(value) : null };
  });
  const connected = required.every((k) => fields.find((f) => f.key === k)?.set);
  const usingDb = required.some((k) => dbCfg[k]);
  return { connected, source: connected ? (usingDb ? "db" : "env") : "none", fields };
}

function maskValue(v: string): string {
  if (v.length <= 6) return "***";
  return `${v.slice(0, 3)}…${v.slice(-3)}`;
}
