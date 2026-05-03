import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { desc } from "drizzle-orm";

export const runtime = "nodejs";

const CreateBody = z.object({
  asin: z.string().min(1),
  amazonUrl: z.string().url(),
  titleEn: z.string().min(1),
  titleKo: z.string().min(1),
  descriptionEn: z.string().default(""),
  descriptionKo: z.string().default(""),
  brand: z.string().nullable().optional(),
  priceUsd: z.number().nonnegative(),
  listPriceUsd: z.number().nullable().optional(),
  priceKrw: z.number().nonnegative(),
  marginPct: z.number().default(30),
  weightGrams: z.number().int().positive().default(500),
  images: z.array(z.string().url()).default([]),
  bullets: z.array(z.string()).default([]),
  attributes: z.array(z.object({ key: z.string(), value: z.string() })).default([]),
  category: z.string().nullable().optional(),
  categoryPath: z.array(z.string()).default([]),
  rating: z.number().nullable().optional(),
  reviewCount: z.number().int().nullable().optional(),
  availability: z.string().nullable().optional(),
  fxRate: z.number().positive(),
});

export async function GET() {
  const rows = await db.select().from(products).orderBy(desc(products.createdAt));
  return NextResponse.json({ ok: true, products: rows });
}

export async function POST(req: Request) {
  try {
    const body = CreateBody.parse(await req.json());
    const id = crypto.randomUUID();
    const now = new Date();
    await db.insert(products).values({
      id,
      asin: body.asin,
      amazonUrl: body.amazonUrl,
      titleEn: body.titleEn,
      titleKo: body.titleKo,
      descriptionEn: body.descriptionEn,
      descriptionKo: body.descriptionKo,
      brand: body.brand ?? null,
      priceUsd: body.priceUsd,
      listPriceUsd: body.listPriceUsd ?? null,
      priceKrw: body.priceKrw,
      marginPct: body.marginPct,
      weightGrams: body.weightGrams,
      images: body.images,
      bullets: body.bullets,
      attributes: body.attributes,
      category: body.category ?? null,
      categoryPath: body.categoryPath,
      rating: body.rating ?? null,
      reviewCount: body.reviewCount ?? null,
      availability: body.availability ?? null,
      fxRate: body.fxRate,
      createdAt: now,
      updatedAt: now,
    });
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    const message = err instanceof Error ? err.message : "create failed";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
