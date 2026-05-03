import { db } from "@/lib/db";
import { products, listings } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { formatKRW } from "@/lib/utils";

export const dynamic = "force-dynamic";

async function getRows() {
  const rows = await db.select().from(products).orderBy(desc(products.createdAt));
  const allListings = await db.select().from(listings);
  const byProduct = new Map<string, { naver?: string; coupang?: string }>();
  for (const l of allListings) {
    const cur = byProduct.get(l.productId) ?? {};
    cur[l.platform] = l.status;
    byProduct.set(l.productId, cur);
  }
  return rows.map((p) => ({ ...p, status: byProduct.get(p.id) ?? {} }));
}

export default async function Home() {
  const rows = await getRows();

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold">상품 대시보드</h1>
          <p className="text-sm text-muted-foreground">아마존에서 가져온 상품과 플랫폼별 등록 상태를 확인하세요.</p>
        </div>
        <Link
          href="/import"
          className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background hover:opacity-90"
        >
          + 상품 가져오기
        </Link>
      </div>

      {rows.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="overflow-hidden rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr className="text-left">
                <th className="px-4 py-3 font-medium">상품</th>
                <th className="px-4 py-3 font-medium">ASIN</th>
                <th className="px-4 py-3 font-medium">판매가</th>
                <th className="px-4 py-3 font-medium">스마트스토어</th>
                <th className="px-4 py-3 font-medium">쿠팡</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-t border-border">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {p.images[0] && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.images[0]} alt="" className="h-10 w-10 rounded object-cover bg-muted" />
                      )}
                      <div className="min-w-0">
                        <div className="truncate font-medium">{p.titleKo}</div>
                        <div className="truncate text-xs text-muted-foreground">{p.titleEn}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{p.asin}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatKRW(p.priceKrw)}</td>
                  <td className="px-4 py-3"><StatusBadge status={p.status.naver} /></td>
                  <td className="px-4 py-3"><StatusBadge status={p.status.coupang} /></td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/products/${p.id}`} className="text-sm text-accent hover:underline">편집 →</Link>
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

function StatusBadge({ status }: { status?: string }) {
  if (!status) return <span className="text-xs text-muted-foreground">미등록</span>;
  const map: Record<string, string> = {
    pending: "bg-zinc-100 text-zinc-700",
    submitted: "bg-amber-100 text-amber-800",
    live: "bg-green-100 text-green-800",
    failed: "bg-red-100 text-red-800",
  };
  const label: Record<string, string> = { pending: "대기", submitted: "제출됨", live: "등록완료", failed: "실패" };
  return <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${map[status] ?? ""}`}>{label[status] ?? status}</span>;
}

function EmptyState() {
  return (
    <div className="rounded-lg border border-dashed border-border bg-muted/30 px-8 py-16 text-center">
      <h3 className="text-lg font-medium">아직 가져온 상품이 없습니다</h3>
      <p className="mt-2 text-sm text-muted-foreground">아마존 URL이나 ASIN을 입력해서 첫 상품을 가져와보세요.</p>
      <Link href="/import" className="mt-6 inline-block rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background">
        상품 가져오기
      </Link>
    </div>
  );
}
