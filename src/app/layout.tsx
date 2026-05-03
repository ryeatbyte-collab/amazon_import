import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cross-Lister · Amazon → 스마트스토어/쿠팡",
  description: "아마존 상품을 네이버 스마트스토어와 쿠팡에 자동 등록",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-background text-foreground antialiased">
        <header className="border-b border-border">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <a href="/" className="flex items-center gap-2 font-semibold">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-foreground text-background text-xs">A→</span>
              <span>Cross-Lister</span>
            </a>
            <nav className="flex items-center gap-5 text-sm text-muted-foreground">
              <a href="/" className="hover:text-foreground">대시보드</a>
              <a href="/import" className="hover:text-foreground">상품 가져오기</a>
              <a href="/settings" className="hover:text-foreground">연동 설정</a>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
