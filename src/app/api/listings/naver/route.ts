import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { products, listings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { buildNaverPayload, submitToNaver } from "@/lib/platforms/naver";
import { getNaverCreds } from "@/lib/platforms/creds";

export const runtime = "nodejs";

const Body = z.object({ productId: z.string() });

export async function POST(req: Request) {
  const { productId } = Body.parse(await req.json());
  const product = (await db.select().from(products).where(eq(products.id, productId))).at(0);
  if (!product) return NextResponse.json({ ok: false, error: "product not found" }, { status: 404 });

  const creds = await getNaverCreds();
  const payload = buildNaverPayload(product, creds);
  const result = await submitToNaver(payload, creds);

  const listingId = crypto.randomUUID();
  await db.insert(listings).values({
    id: listingId,
    productId,
    platform: "naver",
    status: result.ok ? "submitted" : "failed",
    externalId: result.externalId,
    externalUrl: result.externalUrl,
    errorMessage: result.error,
    payload: payload as unknown as Record<string, unknown>,
    submittedAt: new Date(),
  });

  return NextResponse.json({ listingId, ...result });
}
