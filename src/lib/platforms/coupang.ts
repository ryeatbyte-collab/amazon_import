import type { Product } from "@/lib/db/schema";
import type { SubmitResult } from "./naver";
import crypto from "node:crypto";

export type CoupangListingPayload = {
  displayCategoryCode: number;
  sellerProductName: string;
  vendorId: string;
  saleStartedAt: string;
  saleEndedAt: string;
  brand: string;
  generalProductName: string;
  productGroup: string;
  deliveryMethod: "SEQUENCIAL";
  deliveryCompanyCode: string;
  deliveryChargeType: "FREE";
  deliveryCharge: 0;
  freeShipOverAmount: 0;
  outboundShippingPlaceCode: string;
  vendorUserId: string;
  requested: false;
  items: Array<{
    itemName: string;
    originalPrice: number;
    salePrice: number;
    maximumBuyCount: number;
    maximumBuyForPerson: number;
    outboundShippingTimeDay: number;
    images: Array<{ imageOrder: number; imageType: "REPRESENTATION" | "DETAIL"; vendorPath: string }>;
    contents: Array<{ contentsType: "TEXT"; contentDetails: Array<{ content: string; detailType: "TEXT" }> }>;
    notices: Array<{ noticeCategoryName: string; noticeCategoryDetailName: string; content: string }>;
  }>;
};

export type CoupangCreds = {
  accessKey?: string;
  secretKey?: string;
  vendorId?: string;
  categoryCode?: number;
  outboundShippingPlaceCode?: string;
};

export function buildCoupangPayload(product: Product, opts: { vendorId: string; categoryCode?: number; outboundShippingPlaceCode?: string }): CoupangListingPayload {
  return {
    displayCategoryCode: opts.categoryCode ?? 56137,
    sellerProductName: product.titleKo,
    vendorId: opts.vendorId,
    saleStartedAt: new Date().toISOString().slice(0, 19),
    saleEndedAt: "2099-12-31T23:59:59",
    brand: product.brand ?? "Generic",
    generalProductName: product.titleKo,
    productGroup: product.category ?? "기타",
    deliveryMethod: "SEQUENCIAL",
    deliveryCompanyCode: "CJGLS",
    deliveryChargeType: "FREE",
    deliveryCharge: 0,
    freeShipOverAmount: 0,
    outboundShippingPlaceCode: opts.outboundShippingPlaceCode ?? "0000000",
    vendorUserId: opts.vendorId,
    requested: false,
    items: [
      {
        itemName: product.titleKo,
        originalPrice: Math.round(product.priceKrw * 1.1),
        salePrice: product.priceKrw,
        maximumBuyCount: 100,
        maximumBuyForPerson: 0,
        outboundShippingTimeDay: 5,
        images: product.images.map((url, i) => ({
          imageOrder: i,
          imageType: i === 0 ? "REPRESENTATION" : "DETAIL",
          vendorPath: url,
        })),
        contents: [
          {
            contentsType: "TEXT",
            contentDetails: [{ content: product.descriptionKo || product.descriptionEn, detailType: "TEXT" }],
          },
        ],
        notices: [
          {
            noticeCategoryName: "기타 재화",
            noticeCategoryDetailName: "품명 및 모델명",
            content: product.titleKo,
          },
        ],
      },
    ],
  };
}

function signCoupangRequest(method: string, path: string, query: string, accessKey: string, secretKey: string) {
  const datetime = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const message = datetime + method + path + query;
  const hmac = crypto.createHmac("sha256", secretKey).update(message).digest("hex");
  return `CEA algorithm=HmacSHA256, access-key=${accessKey}, signed-date=${datetime}, signature=${hmac}`;
}

export async function submitToCoupang(payload: CoupangListingPayload, creds: CoupangCreds): Promise<SubmitResult> {
  const { accessKey, secretKey } = creds;
  if (!accessKey || !secretKey) {
    return {
      ok: false,
      error: "쿠팡 윙 API 자격증명이 설정되지 않았습니다. /settings에서 Access Key/Secret Key/Vendor ID를 입력하세요.",
    };
  }

  try {
    const path = "/v2/providers/seller_api/apis/api/v1/marketplace/seller-products";
    const auth = signCoupangRequest("POST", path, "", accessKey, secretKey);

    const res = await fetch(`https://api-gateway.coupang.com${path}`, {
      method: "POST",
      headers: { Authorization: auth, "Content-Type": "application/json;charset=UTF-8" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) return { ok: false, error: `쿠팡 API ${res.status}: ${(await res.text()).slice(0, 300)}` };
    const json = (await res.json()) as { data?: { sellerProductId?: number } };
    const id = json.data?.sellerProductId?.toString();
    return {
      ok: true,
      externalId: id,
      externalUrl: id ? `https://www.coupang.com/vp/products/${id}` : undefined,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "쿠팡 등록 중 오류" };
  }
}
