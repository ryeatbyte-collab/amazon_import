import type { Product } from "@/lib/db/schema";

export type NaverListingPayload = {
  originProduct: {
    name: string;
    detailContent: string;
    images: { representativeImage: { url: string }; optionalImages: { url: string }[] };
    salePrice: number;
    stockQuantity: number;
    deliveryInfo: { deliveryType: "DELIVERY"; deliveryAttributeType: "NORMAL"; deliveryFee: { deliveryFeeType: "FREE" } };
    detailAttribute: {
      afterServiceInfo: { afterServiceTelephoneNumber: string; afterServiceGuideContent: string };
      originAreaInfo: { originAreaCode: string; importer: string };
    };
    leafCategoryId: string;
  };
  smartstoreChannelProduct: { naverShoppingRegistration: boolean; channelProductDisplayStatusType: "ON" };
};

export type NaverCreds = { clientId?: string; clientSecret?: string; csPhone?: string; categoryId?: string };

export type SubmitResult = {
  ok: boolean;
  externalId?: string;
  externalUrl?: string;
  error?: string;
};

export function buildNaverPayload(product: Product, opts: NaverCreds): NaverListingPayload {
  const [hero, ...rest] = product.images;
  return {
    originProduct: {
      name: product.titleKo,
      detailContent: product.descriptionKo || product.descriptionEn,
      images: {
        representativeImage: { url: hero ?? "" },
        optionalImages: rest.map((url) => ({ url })),
      },
      salePrice: product.priceKrw,
      stockQuantity: 100,
      deliveryInfo: {
        deliveryType: "DELIVERY",
        deliveryAttributeType: "NORMAL",
        deliveryFee: { deliveryFeeType: "FREE" },
      },
      detailAttribute: {
        afterServiceInfo: {
          afterServiceTelephoneNumber: opts.csPhone ?? "000-0000-0000",
          afterServiceGuideContent: "구매 후 7일 이내 미사용 제품 교환/환불 가능",
        },
        originAreaInfo: { originAreaCode: "0204023", importer: "Amazon Cross-Lister" },
      },
      leafCategoryId: opts.categoryId ?? "50000000",
    },
    smartstoreChannelProduct: { naverShoppingRegistration: true, channelProductDisplayStatusType: "ON" },
  };
}

export async function submitToNaver(payload: NaverListingPayload, creds: NaverCreds): Promise<SubmitResult> {
  const { clientId, clientSecret } = creds;
  if (!clientId || !clientSecret) {
    return {
      ok: false,
      error: "네이버 커머스 API 자격증명이 설정되지 않았습니다. /settings에서 Application ID/Secret을 입력하세요.",
    };
  }

  try {
    const ts = Date.now();
    const signed = await signNaverClientSecret(clientId, clientSecret, ts);
    const tokenRes = await fetch("https://api.commerce.naver.com/external/v1/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        timestamp: ts.toString(),
        grant_type: "client_credentials",
        client_secret_sign: signed,
        type: "SELF",
      }),
    });
    if (!tokenRes.ok) {
      return { ok: false, error: `네이버 토큰 발급 실패 ${tokenRes.status}: ${(await tokenRes.text()).slice(0, 300)}` };
    }
    const { access_token } = (await tokenRes.json()) as { access_token: string };

    const res = await fetch("https://api.commerce.naver.com/external/v2/products", {
      method: "POST",
      headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return { ok: false, error: `네이버 상품 등록 실패 ${res.status}: ${(await res.text()).slice(0, 300)}` };
    }
    const json = (await res.json()) as { originProductNo?: number; smartstoreChannelProductNo?: number };
    const id = (json.smartstoreChannelProductNo ?? json.originProductNo)?.toString();
    return {
      ok: true,
      externalId: id,
      externalUrl: id ? `https://smartstore.naver.com/main/products/${id}` : undefined,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "네이버 등록 중 오류" };
  }
}

// Naver Commerce API requires the client_secret to be used as a bcrypt salt
// over `${clientId}_${timestamp}`. Loaded dynamically so the bcryptjs dep is
// only required when user actually attempts a real submission.
async function signNaverClientSecret(clientId: string, clientSecret: string, timestamp: number): Promise<string> {
  let bcrypt: typeof import("bcryptjs");
  try {
    bcrypt = await import("bcryptjs");
  } catch {
    throw new Error("bcryptjs 모듈이 필요합니다. `npm i bcryptjs` 실행 후 다시 시도하세요.");
  }
  const password = `${clientId}_${timestamp}`;
  const hashed = bcrypt.hashSync(password, clientSecret);
  return Buffer.from(hashed, "utf-8").toString("base64");
}
