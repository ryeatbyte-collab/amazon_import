import { NextResponse } from "next/server";
import { z } from "zod";
import { fetchAmazonProduct } from "@/lib/platforms/amazon";

export const runtime = "nodejs";

const Body = z.object({ input: z.string().min(1) });

export async function POST(req: Request) {
  try {
    const { input } = Body.parse(await req.json());
    const product = await fetchAmazonProduct(input);
    return NextResponse.json({ ok: true, product });
  } catch (err) {
    const message = err instanceof Error ? err.message : "fetch failed";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
