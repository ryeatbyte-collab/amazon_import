import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { settings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getNaverStatus, getCoupangStatus } from "@/lib/platforms/creds";

export const runtime = "nodejs";

const Body = z.object({
  platform: z.enum(["naver", "coupang"]),
  config: z.record(z.string(), z.string()),
});

export async function GET() {
  const [naver, coupang] = await Promise.all([getNaverStatus(), getCoupangStatus()]);
  return NextResponse.json({ ok: true, naver, coupang });
}

export async function POST(req: Request) {
  try {
    const { platform, config } = Body.parse(await req.json());
    // Strip empty strings so users can clear fields
    const filtered = Object.fromEntries(Object.entries(config).filter(([, v]) => v.trim().length > 0));
    const existing = (await db.select().from(settings).where(eq(settings.platform, platform))).at(0);
    if (existing) {
      await db.update(settings).set({ config: filtered, updatedAt: new Date() }).where(eq(settings.platform, platform));
    } else {
      await db.insert(settings).values({ platform, config: filtered, updatedAt: new Date() });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "save failed" }, { status: 400 });
  }
}
