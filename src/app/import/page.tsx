"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { AmazonProduct } from "@/lib/platforms/amazon";

const DEFAULT_FX = 1380;
const DEFAULT_MARGIN = 30;

export default function ImportPage() {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [product, setProduct] = useState<AmazonProduct | null>(null);

  const [titleKo, setTitleKo] = useState("");
  const [descriptionKo, setDescriptionKo] = useState("");
  const [fxRate, setFxRate] = useState(DEFAULT_FX);
  const [fxSource, setFxSource] = useState<string>("default");
  const [fxDate, setFxDate] = useState<string | undefined>(undefined);
  const [marginPct, setMarginPct] = useState(DEFAULT_MARGIN);
  const [weightGrams, setWeightGrams] = useState(500);

  useEffect(() => {
    void loadFx();
  }, []);

  async function loadFx() {
    try {
      const res = await fetch("/api/fx");
      const json = await res.json();
      if (json.rate) {
        setFxRate(Math.round(json.rate));
        setFxSource(json.source);
        setFxDate(json.date);
      }
    } catch {
      // keep default
    }
  }

  async function fetchProduct() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/amazon/fetch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error ?? "fetch failed");
      const p = json.product as AmazonProduct;
      setProduct(p);
      setTitleKo(p.title);
      setDescriptionKo([p.description, ...p.bullets.map((b) => `• ${b}`)].filter(Boolean).join("\n"));
      const dimAttr = p.attributes.find((a) => /weight/i.test(a.key));
      if (dimAttr) {
        const grams = parseGrams(dimAttr.value);
        if (grams) setWeightGrams(grams);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "fetch failed");
    } finally {
      setLoading(false);
    }
  }

  const priceKrw = product ? Math.round(product.priceUsd * fxRate * (1 + marginPct / 100)) : 0;
  const savings = product?.listPriceUsd ? Math.round(((product.listPriceUsd - product.priceUsd) / product.listPriceUsd) * 100) : null;

  async function save() {
    if (!product) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asin: product.asin,
          amazonUrl: product.url,
          titleEn: product.title,
          titleKo,
          descriptionEn: product.description,
          descriptionKo,
          brand: product.brand,
          priceUsd: product.priceUsd,
          listPriceUsd: product.listPriceUsd,
          priceKrw,
          marginPct,
          weightGrams,
          images: product.images,
          bullets: product.bullets,
          attributes: product.attributes,
          category: product.category,
          categoryPath: product.categoryPath,
          rating: product.rating,
          reviewCount: product.reviewCount,
          availability: product.availability,
          fxRate,
        }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error ?? "save failed");
      router.push(`/products/${json.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "save failed");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">상품 가져오기</h1>
        <p className="text-sm text-muted-foreground">
          아마존 URL 또는 ASIN을 입력하면 가격, 평점, 이미지, 옵션 정보를 모두 자동으로 가져옵니다.
        </p>
      </div>

      <div className="rounded-lg border border-border p-5 space-y-3">
        <label className="block text-sm font-medium">Amazon URL 또는 ASIN</label>
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="https://www.amazon.com/dp/B0B995WV5L 또는 B0B995WV5L"
            className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent/40"
          />
          <button
            onClick={fetchProduct}
            disabled={loading || !input.trim()}
            className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
          >
            {loading ? "가져오는 중…" : "가져오기"}
          </button>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>

      {product && (
        <div className="space-y-5 rounded-lg border border-border p-5">
          <div className="flex gap-4">
            {product.images[0] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={product.images[0]} alt="" className="h-32 w-32 rounded object-cover bg-muted" />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-mono text-muted-foreground">
                ASIN: {product.asin}
                {product.categoryPath.length > 0 && <> · {product.categoryPath.join(" › ")}</>}
              </div>
              <div className="mt-1 font-medium">{product.title}</div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                {product.brand && <span className="text-muted-foreground">브랜드: <span className="text-foreground">{product.brand}</span></span>}
                <span className="font-semibold">${product.priceUsd.toFixed(2)}</span>
                {product.listPriceUsd && product.listPriceUsd > product.priceUsd && (
                  <>
                    <span className="text-muted-foreground line-through">${product.listPriceUsd.toFixed(2)}</span>
                    {savings !== null && <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs font-medium text-red-700">-{savings}%</span>}
                  </>
                )}
                {product.rating !== null && (
                  <span className="text-muted-foreground">
                    ⭐ {product.rating.toFixed(1)}
                    {product.reviewCount ? ` (${product.reviewCount.toLocaleString()})` : ""}
                  </span>
                )}
                {product.availability && <span className="text-xs text-muted-foreground">· {product.availability}</span>}
                <span className="text-xs text-muted-foreground">· 이미지 {product.images.length}장</span>
              </div>
              {product.currency !== "USD" && (
                <p className="mt-2 text-xs text-amber-700">⚠️ Amazon이 {product.currency} 가격으로 응답했습니다 — 환율 변환을 확인하세요.</p>
              )}
            </div>
          </div>

          {product.attributes.length > 0 && (
            <div className="rounded-md border border-border bg-muted/30 p-3">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">상품 속성 ({product.attributes.length})</div>
              <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                {product.attributes.slice(0, 12).map((a) => (
                  <div key={a.key} className="flex gap-2">
                    <dt className="min-w-24 text-muted-foreground">{a.key}</dt>
                    <dd className="flex-1 truncate" title={a.value}>{a.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {product.bullets.length > 0 && (
            <div className="rounded-md border border-border bg-muted/30 p-3">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">주요 특징 ({product.bullets.length})</div>
              <ul className="space-y-1 text-sm">
                {product.bullets.slice(0, 6).map((b, i) => (
                  <li key={i} className="text-muted-foreground">• {b}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="한국어 상품명">
              <input
                value={titleKo}
                onChange={(e) => setTitleKo(e.target.value)}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              />
            </Field>

            <Field
              label={`환율 (USD → KRW) · ${fxSource === "frankfurter.app" ? `frankfurter.app${fxDate ? " · " + fxDate : ""}` : fxSource}`}
            >
              <div className="flex gap-2">
                <input
                  type="number"
                  value={fxRate}
                  onChange={(e) => setFxRate(Number(e.target.value))}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
                <button onClick={loadFx} className="rounded-md border border-border px-3 text-xs hover:bg-muted">↻</button>
              </div>
            </Field>

            <Field label="마진율 (%)">
              <input
                type="number"
                value={marginPct}
                onChange={(e) => setMarginPct(Number(e.target.value))}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              />
            </Field>

            <Field label="배송 무게 (g)">
              <input
                type="number"
                value={weightGrams}
                onChange={(e) => setWeightGrams(Number(e.target.value))}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              />
            </Field>
          </div>

          <Field label="한국어 상세 설명">
            <textarea
              value={descriptionKo}
              onChange={(e) => setDescriptionKo(e.target.value)}
              rows={8}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </Field>

          <div className="flex items-center justify-between rounded-md bg-muted/50 px-4 py-3">
            <div>
              <div className="text-xs text-muted-foreground">계산된 판매가 = ${product.priceUsd.toFixed(2)} × {fxRate} × (1 + {marginPct}%)</div>
              <div className="text-2xl font-semibold">₩{priceKrw.toLocaleString("ko-KR")}</div>
            </div>
            <button
              onClick={save}
              disabled={loading || !titleKo.trim() || product.priceUsd <= 0}
              className="rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              저장 후 등록 화면으로
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium mb-1.5">{label}</span>
      {children}
    </label>
  );
}

function parseGrams(s: string): number | null {
  const m = s.match(/([\d.]+)\s*(g|gram|kg|kilogram|lb|pound|oz|ounce)s?\b/i);
  if (!m) return null;
  const n = parseFloat(m[1]);
  const unit = m[2].toLowerCase();
  if (unit.startsWith("kg") || unit.startsWith("kilo")) return Math.round(n * 1000);
  if (unit.startsWith("lb") || unit.startsWith("pound")) return Math.round(n * 453.592);
  if (unit.startsWith("oz") || unit.startsWith("ounce")) return Math.round(n * 28.3495);
  return Math.round(n);
}
