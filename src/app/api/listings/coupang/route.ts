import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { products, listings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { buildCoupangPayload, submitToCoupang } from "@/lib/platforms/coupang";
import { getCoupangCreds } from "@/lib/platforms/creds";

export const runtime = "nodejs";

const Body = z.object({ productId: z.string() });

export async function POST(req: Request) {
  const { productId } = Body.parse(await req.json());
  const product = (await db.select().from(products).where(eq(products.id, productId))).at(0);
  if (!product) return NextResponse.json({ ok: false, error: "product not found" }, { status: 404 });

  const creds = await getCoupangCreds();
  if (!creds.vendorId) {
    return NextResponse.json({
      ok: false,
      error: "쿠팡 Vendor ID가 설정되지 않았습니다. /settings에서 입력하세요.",
    }, { status: 400 });
  }

  const payload = buildCoupangPayload(product, {
    vendorId: creds.vendorId,
    categoryCode: creds.categoryCode,
    outboundShippingPlaceCode: creds.outboundShippingPlaceCode,
  });
  const result = await submitToCoupang(payload, creds);

  const listingId = crypto.randomUUID();
  await db.insert(listings).values({
    id: listingId,
    productId,
    platform: "coupang",
    status: result.ok ? "submitted" : "failed",
    externalId: result.externalId,
    externalUrl: result.externalUrl,
    errorMessage: result.error,
    payload: payload as unknown as Record<string, unknown>,
    submittedAt: new Date(),
  });

  return NextResponse.json({ listingId, ...result });
}
