import { getNaverStatus, getCoupangStatus } from "@/lib/platforms/creds";
import { SettingsForm } from "./form";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [naver, coupang] = await Promise.all([getNaverStatus(), getCoupangStatus()]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">플랫폼 연동 설정</h1>
        <p className="text-sm text-muted-foreground">
          네이버 스마트스토어와 쿠팡에 실제 등록하려면 각 플랫폼의 API 자격증명이 필요합니다.
          입력한 값은 로컬 SQLite DB(<code className="rounded bg-muted px-1">data/app.db</code>)에 저장됩니다.
        </p>
      </div>

      <SettingsForm
        title="네이버 스마트스토어"
        platform="naver"
        status={naver}
        helpUrl="https://apicenter.commerce.naver.com/"
        helpText={
          <>
            <strong>네이버 커머스 API 센터</strong>에서 애플리케이션을 생성하고
            <em> Application ID / Application Secret</em>을 발급받으세요.
            스마트스토어 판매자 승인이 필요합니다. CS 전화번호는 상품 등록 시 노출되는 고객센터 번호입니다.
          </>
        }
        fields={[
          { key: "clientId", label: "Application ID (Client ID)", required: true },
          { key: "clientSecret", label: "Application Secret", required: true, secret: true },
          { key: "csPhone", label: "CS 전화번호 (예: 02-1234-5678)" },
          { key: "categoryId", label: "기본 카테고리 ID (네이버 leafCategoryId)" },
        ]}
      />

      <SettingsForm
        title="쿠팡"
        platform="coupang"
        status={coupang}
        helpUrl="https://wing.coupang.com"
        helpText={
          <>
            <strong>쿠팡 Wing</strong>에 로그인 후 [API 관리] 메뉴에서
            <em> Access Key, Secret Key, Vendor ID</em>를 확인하세요.
            출고지 코드(outboundShippingPlaceCode)는 [배송정보 관리]에서 확인할 수 있습니다.
          </>
        }
        fields={[
          { key: "accessKey", label: "Access Key", required: true },
          { key: "secretKey", label: "Secret Key", required: true, secret: true },
          { key: "vendorId", label: "Vendor ID (예: A00012345)", required: true },
          { key: "outboundShippingPlaceCode", label: "출고지 코드" },
        ]}
      />

      <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <strong>주의:</strong> Naver Commerce API는 <code>bcryptjs</code> 모듈로 client_secret을 서명합니다.
        실제 호출을 시도하기 전에 <code className="rounded bg-amber-100 px-1">npm i bcryptjs</code>를 실행하세요.
        쿠팡 Wing API는 추가 의존성이 필요 없습니다.
      </div>
    </div>
  );
}
