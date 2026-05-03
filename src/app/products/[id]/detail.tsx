"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Product, Listing } from "@/lib/db/schema";
import { formatKRW, formatUSD } from "@/lib/utils";

export function ProductDetail({
  product,
  listings,
  naverConnected,
  coupangConnected,
}: {
  product: Product;
  listings: Listing[];
  naverConnected: boolean;
  coupangConnected: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [submitting, setSubmitting] = useState<"naver" | "coupang" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [titleKo, setTitleKo] = useState(product.titleKo);
  const [descriptionKo, setDescriptionKo] = useState(product.descriptionKo);
  const [priceKrw, setPriceKrw] = useState(product.priceKrw);

  const naver = listings.find((l) => l.platform === "naver");
  const coupang = listings.find((l) => l.platform === "coupang");

  async function save() {
    setError(null);
    const res = await fetch(`/api/products/${product.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ titleKo, descriptionKo, priceKrw }),
    });
    const json = await res.json();
    if (!json.ok) {
      setError(json.error ?? "저장 실패");
      return;
    }
    start(() => router.refresh());
  }

  async function listOn(platform: "naver" | "coupang") {
    setSubmitting(platform);
    setError(null);
    try {
      const res = await fetch(`/api/listings/${platform}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error ?? "등록 실패");
      start(() => router.refresh());
    } catch (e) {
      setError(e instanceof Error ? e.message : "등록 실패");
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <a href="/" className="text-sm text-muted-foreground hover:text-foreground">← 대시보드</a>
        <h1 className="mt-2 text-2xl font-semibold">{product.titleKo}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span>ASIN <span className="font-mono">{product.asin}</span></span>
          <a href={product.amazonUrl} target="_blank" rel="noreferrer" className="hover:underline">아마존 원본 보기 ↗</a>
          {product.brand && <span>· 브랜드 {product.brand}</span>}
          {product.rating != null && (
            <span>· ⭐ {product.rating.toFixed(1)} {product.reviewCount ? `(${product.reviewCount.toLocaleString()})` : ""}</span>
          )}
          {product.categoryPath.length > 0 && <span>· {product.categoryPath.join(" › ")}</span>}
        </div>
        <div className="mt-1 text-sm text-muted-foreground">
          원가 ${product.priceUsd.toFixed(2)}
          {product.listPriceUsd && product.listPriceUsd > product.priceUsd && (
            <span className="ml-2 line-through">${product.listPriceUsd.toFixed(2)}</span>
          )}
          <span className="ml-2">· 환율 {product.fxRate.toLocaleString()} · 마진 {product.marginPct}%</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5 rounded-lg border border-border p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">상품 정보</h2>

          {product.images.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {product.images.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={src} alt="" className="h-24 w-24 flex-none rounded border border-border object-cover bg-muted" />
              ))}
            </div>
          )}

          {product.attributes.length > 0 && (
            <div className="rounded-md border border-border bg-muted/30 p-3">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">상품 속성</div>
              <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                {product.attributes.map((a, i) => (
                  <div key={i} className="flex gap-2">
                    <dt className="min-w-24 text-muted-foreground">{a.key}</dt>
                    <dd className="flex-1 truncate" title={a.value}>{a.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {product.bullets.length > 0 && (
            <div className="rounded-md border border-border bg-muted/30 p-3">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">주요 특징</div>
              <ul className="space-y-1 text-sm text-muted-foreground">
                {product.bullets.map((b, i) => <li key={i}>• {b}</li>)}
              </ul>
            </div>
          )}

          <label className="block">
            <span className="block text-sm font-medium mb-1.5">한국어 상품명</span>
            <input value={titleKo} onChange={(e) => setTitleKo(e.target.value)} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
          </label>

          <label className="block">
            <span className="block text-sm font-medium mb-1.5">판매가 (KRW)</span>
            <input type="number" value={priceKrw} onChange={(e) => setPriceKrw(Number(e.target.value))} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
            <span className="mt-1 block text-xs text-muted-foreground">
              원가 {formatUSD(product.priceUsd)} · 마진 {product.marginPct}%
            </span>
          </label>

          <label className="block">
            <span className="block text-sm font-medium mb-1.5">한국어 상세 설명</span>
            <textarea value={descriptionKo} onChange={(e) => setDescriptionKo(e.target.value)} rows={8} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
          </label>

          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">판매가 {formatKRW(priceKrw)}</div>
            <button onClick={save} disabled={pending} className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50">
              {pending ? "저장 중…" : "변경사항 저장"}
            </button>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>

        <div className="space-y-4">
          <PlatformCard
            name="네이버 스마트스토어"
            color="bg-green-600"
            listing={naver}
            connected={naverConnected}
            onSubmit={() => listOn("naver")}
            busy={submitting === "naver"}
          />
          <PlatformCard
            name="쿠팡"
            color="bg-orange-500"
            listing={coupang}
            connected={coupangConnected}
            onSubmit={() => listOn("coupang")}
            busy={submitting === "coupang"}
          />
          <div className="rounded-md bg-muted/50 px-4 py-3 text-xs text-muted-foreground leading-relaxed">
            아직 자격증명이 설정되지 않은 플랫폼은 등록 시도 시 명확한 에러를 반환합니다.
            가짜 등록 URL을 만들지 않습니다. <a href="/settings" className="text-accent hover:underline">연동 설정에서</a>{" "}
            API 키를 입력하세요.
          </div>
        </div>
      </div>

      {listings.length > 0 && (
        <div className="rounded-lg border border-border">
          <div className="border-b border-border bg-muted px-4 py-2 text-sm font-semibold">등록 이력</div>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-medium">플랫폼</th>
                <th className="px-4 py-2 font-medium">상태</th>
                <th className="px-4 py-2 font-medium">외부 ID</th>
                <th className="px-4 py-2 font-medium">제출 시각</th>
              </tr>
            </thead>
            <tbody>
              {listings.map((l) => (
                <tr key={l.id} className="border-t border-border">
                  <td className="px-4 py-2">{l.platform === "naver" ? "스마트스토어" : "쿠팡"}</td>
                  <td className="px-4 py-2">{l.status}</td>
                  <td className="px-4 py-2 font-mono text-xs">
                    {l.externalUrl ? <a href={l.externalUrl} target="_blank" rel="noreferrer" className="hover:underline">{l.externalId}</a> : l.errorMessage ?? "-"}
                  </td>
                  <td className="px-4 py-2 text-xs text-muted-foreground">
                    {l.submittedAt ? new Date(l.submittedAt).toLocaleString("ko-KR") : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function PlatformCard({
  name,
  color,
  listing,
  connected,
  onSubmit,
  busy,
}: {
  name: string;
  color: string;
  listing: Listing | undefined;
  connected: boolean;
  onSubmit: () => void;
  busy: boolean;
}) {
  const isLive = listing?.status === "submitted" || listing?.status === "live";
  return (
    <div className="rounded-lg border border-border p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`inline-block h-2.5 w-2.5 rounded-full ${color}`} />
          <span className="font-medium">{name}</span>
        </div>
        <span className="text-xs text-muted-foreground">
          {!connected
            ? "API 미연동"
            : isLive
              ? "등록됨"
              : listing?.status === "failed"
                ? "실패"
                : "미등록"}
        </span>
      </div>

      {!connected ? (
        <div className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">
          자격증명이 없습니다.{" "}
          <a href="/settings" className="font-medium underline">연동 설정</a>에서 입력 후 등록하세요.
        </div>
      ) : (
        <>
          {listing?.externalUrl && (
            <a href={listing.externalUrl} target="_blank" rel="noreferrer" className="mt-2 block truncate text-xs text-accent hover:underline">
              {listing.externalUrl}
            </a>
          )}
          {listing?.errorMessage && (
            <p className="mt-2 break-words text-xs text-red-600">{listing.errorMessage}</p>
          )}
        </>
      )}

      <button
        onClick={onSubmit}
        disabled={busy || !connected}
        className="mt-3 w-full rounded-md bg-foreground px-3 py-2 text-sm font-medium text-background disabled:opacity-50"
        title={!connected ? "API 연동 후 사용 가능" : undefined}
      >
        {!connected ? "API 설정 필요" : busy ? "등록 중…" : isLive ? "재등록" : "지금 등록"}
      </button>
    </div>
  );
}
