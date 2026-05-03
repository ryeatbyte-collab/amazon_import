import { db } from "@/lib/db";
import { products, listings } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ProductDetail } from "./detail";
import { getNaverStatus, getCoupangStatus } from "@/lib/platforms/creds";

export const dynamic = "force-dynamic";

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = (await db.select().from(products).where(eq(products.id, id))).at(0);
  if (!product) notFound();
  const [productListings, naverStatus, coupangStatus] = await Promise.all([
    db.select().from(listings).where(eq(listings.productId, id)).orderBy(desc(listings.createdAt)),
    getNaverStatus(),
    getCoupangStatus(),
  ]);

  return (
    <ProductDetail
      product={product}
      listings={productListings}
      naverConnected={naverStatus.connected}
      coupangConnected={coupangStatus.connected}
    />
  );
}
