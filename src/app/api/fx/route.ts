import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const revalidate = 3600;

export async function GET() {
  try {
    const res = await fetch("https://api.frankfurter.app/latest?from=USD&to=KRW", {
      next: { revalidate: 3600 },
    });
    if (!res.ok) throw new Error(`upstream ${res.status}`);
    const json = (await res.json()) as { date?: string; rates?: { KRW?: number } };
    const rate = json.rates?.KRW;
    if (!rate) throw new Error("no KRW rate in response");
    return NextResponse.json({ ok: true, rate, date: json.date, source: "frankfurter.app" });
  } catch (err) {
    return NextResponse.json({
      ok: false,
      rate: 1380,
      source: "fallback",
      error: err instanceof Error ? err.message : "fx fetch failed",
    });
  }
}
