import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { products, listings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";

const PatchBody = z.object({
  titleKo: z.string().optional(),
  descriptionKo: z.string().optional(),
  priceKrw: z.number().optional(),
  marginPct: z.number().optional(),
  weightGrams: z.number().optional(),
  images: z.array(z.string()).optional(),
  category: z.string().nullable().optional(),
});

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = (await db.select().from(products).where(eq(products.id, id))).at(0);
  if (!product) return NextResponse.json({ ok: false, error: "not found" }, { status: 404 });
  const productListings = await db.select().from(listings).where(eq(listings.productId, id));
  return NextResponse.json({ ok: true, product, listings: productListings });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const patch = PatchBody.parse(await req.json());
  await db
    .update(products)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(products.id, id));
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await db.delete(products).where(eq(products.id, id));
  return NextResponse.json({ ok: true });
}
