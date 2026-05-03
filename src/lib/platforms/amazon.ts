import * as cheerio from "cheerio";

export type AmazonAttribute = { key: string; value: string };

export type AmazonProduct = {
  asin: string;
  url: string;
  title: string;
  brand: string | null;
  priceUsd: number;
  listPriceUsd: number | null;
  currency: "USD" | "KRW" | "OTHER";
  rating: number | null;
  reviewCount: number | null;
  bullets: string[];
  description: string;
  images: string[];
  category: string | null;
  categoryPath: string[];
  attributes: AmazonAttribute[];
  availability: string | null;
};

const ASIN_RE = /\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i;

export function extractAsin(input: string): string | null {
  const trimmed = input.trim();
  if (/^[A-Z0-9]{10}$/i.test(trimmed)) return trimmed.toUpperCase();
  const m = trimmed.match(ASIN_RE);
  return m ? m[1].toUpperCase() : null;
}

export function canonicalUrl(asin: string) {
  return `https://www.amazon.com/dp/${asin}`;
}

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

export async function fetchAmazonProduct(input: string): Promise<AmazonProduct> {
  const asin = extractAsin(input);
  if (!asin) throw new Error("유효한 Amazon URL 또는 ASIN이 아닙니다");

  const url = canonicalUrl(asin);

  let html = "";
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": UA,
        "Accept-Language": "en-US,en;q=0.9",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        // Force USD pricing instead of geographic auto-localization
        Cookie: "i18n-prefs=USD; lc-main=en_US",
      },
      cache: "no-store",
    });
    if (res.ok) html = await res.text();
  } catch {
    // fall through to mock
  }

  if (!html || html.length < 5000 || /Robot Check|api-services-support/i.test(html)) {
    return mockProduct(asin, url);
  }

  return parseAmazonHtml(html, asin, url);
}

export function parseAmazonHtml(html: string, asin: string, url: string): AmazonProduct {
  const $ = cheerio.load(html);

  const title = clean($("#productTitle").text()) || clean($("h1").first().text()) || `Amazon ${asin}`;

  const { priceUsd, currency, listPriceUsd } = extractPrices($);
  const { rating, reviewCount } = extractRating($);
  const bullets = extractBullets($);
  const description = clean(
    $("#productDescription").text() || $("#aplus_feature_div").text() || bullets.join(" · ")
  ).slice(0, 4000);
  const images = extractImages($, html);
  const { categoryPath } = extractBreadcrumbs($);
  const category = categoryPath.length ? categoryPath[categoryPath.length - 1] : null;
  const attributes = extractAttributes($);
  const brand = pickAttr(attributes, ["Brand"]) ?? extractByline($);
  const availability = clean($("#availability span").first().text()) || null;

  return {
    asin,
    url,
    title,
    brand,
    priceUsd,
    listPriceUsd,
    currency,
    rating,
    reviewCount,
    bullets,
    description,
    images,
    category,
    categoryPath,
    attributes,
    availability,
  };
}

function clean(s: string) {
  return s.replace(/\s+/g, " ").trim();
}

function extractPrices($: cheerio.CheerioAPI): { priceUsd: number; currency: "USD" | "KRW" | "OTHER"; listPriceUsd: number | null } {
  const candidates: { value: number; currency: "USD" | "KRW" | "OTHER"; isList: boolean }[] = [];

  const pushFrom = (selector: string, isList: boolean) => {
    $(selector).each((_, e) => {
      const txt = $(e).text().trim();
      if (!txt) return;
      const parsed = parsePriceText(txt);
      if (parsed) candidates.push({ ...parsed, isList });
    });
  };

  pushFrom("#corePriceDisplay_desktop_feature_div .priceToPay .a-offscreen, #apex_desktop .priceToPay .a-offscreen, .priceToPay .a-offscreen", false);
  pushFrom('.a-text-price[data-a-strike="true"] .a-offscreen, .basisPrice .a-offscreen', true);
  pushFrom("#corePrice_feature_div .a-offscreen, #corePrice_desktop .a-offscreen", false);
  pushFrom(".a-price .a-offscreen", false);

  const sale = candidates.find((c) => !c.isList && c.value > 0);
  const list = candidates.find((c) => c.isList && c.value > 0);

  return {
    priceUsd: sale?.value ?? 0,
    currency: sale?.currency ?? "OTHER",
    listPriceUsd: list?.value ?? null,
  };
}

function parsePriceText(text: string): { value: number; currency: "USD" | "KRW" | "OTHER" } | null {
  const t = text.trim();
  let currency: "USD" | "KRW" | "OTHER" = "OTHER";
  if (/^\$|\bUSD\b/i.test(t)) currency = "USD";
  else if (/^₩|\bKRW\b/i.test(t)) currency = "KRW";

  const m = t.match(/[\d,]+(?:\.\d+)?/);
  if (!m) return null;
  const value = parseFloat(m[0].replace(/,/g, ""));
  if (!Number.isFinite(value) || value <= 0) return null;
  return { value, currency };
}

function extractRating($: cheerio.CheerioAPI): { rating: number | null; reviewCount: number | null } {
  const ratingTitle = $("#acrPopover").attr("title") || $("[data-hook='rating-out-of-text']").first().text() || "";
  const ratingMatch = ratingTitle.match(/(\d+(?:\.\d+)?)\s*out of\s*5/i);
  const rating = ratingMatch ? parseFloat(ratingMatch[1]) : null;

  const reviewsText = $("#acrCustomerReviewText").attr("aria-label") || $("#acrCustomerReviewText").text() || "";
  const reviewMatch = reviewsText.match(/([\d,]+)/);
  const reviewCount = reviewMatch ? parseInt(reviewMatch[1].replace(/,/g, ""), 10) : null;

  return { rating, reviewCount };
}

function extractBullets($: cheerio.CheerioAPI): string[] {
  const out: string[] = [];
  $("#feature-bullets ul li .a-list-item").each((_, el) => {
    const t = clean($(el).text());
    if (t && !/^Make sure|^Hide|^Hidden/i.test(t)) out.push(t);
  });
  return out.slice(0, 12);
}

function extractImages($: cheerio.CheerioAPI, html: string): string[] {
  const set = new Set<string>();

  // Best source: hi-res images embedded in JS payload
  for (const m of html.matchAll(/"hiRes":"(https:\/\/m\.media-amazon\.com\/images\/I\/[^"]+\.(?:jpg|jpeg|png))"/gi)) {
    set.add(m[1]);
  }
  for (const m of html.matchAll(/"large":"(https:\/\/m\.media-amazon\.com\/images\/I\/[^"]+\.(?:jpg|jpeg|png))"/gi)) {
    if (set.size < 10) set.add(m[1]);
  }

  // Fallback: thumbnails upgraded to full size
  if (set.size === 0) {
    $("#altImages img, #imageBlock img").each((_, el) => {
      const src = ($(el).attr("data-old-hires") || $(el).attr("src") || "").replace(/\._[A-Z0-9_,]+_\./i, ".");
      if (src.startsWith("http") && !src.includes("sprite") && !src.endsWith(".gif")) set.add(src);
    });
  }

  return [...set].slice(0, 12);
}

function extractBreadcrumbs($: cheerio.CheerioAPI): { categoryPath: string[] } {
  const path: string[] = [];
  $("#wayfinding-breadcrumbs_feature_div a").each((_, el) => {
    const t = clean($(el).text());
    if (t) path.push(t);
  });
  return { categoryPath: path };
}

function extractAttributes($: cheerio.CheerioAPI): AmazonAttribute[] {
  const out: AmazonAttribute[] = [];
  const seen = new Set<string>();

  // Product Overview rows: <tr class="po-material"><td>Material</td><td>Plastic</td></tr>
  $("tr[class*='po-']").each((_, el) => {
    const cells = $(el).find("td");
    if (cells.length >= 2) {
      const key = clean($(cells[0]).text());
      const value = clean($(cells[1]).text());
      if (key && value && !seen.has(key)) {
        seen.add(key);
        out.push({ key, value });
      }
    }
  });

  // Detail bullets format: "Brand ‎: Foo" pairs
  $("#detailBullets_feature_div li").each((_, el) => {
    const txt = clean($(el).text());
    const m = txt.match(/^([^:]+?)\s*[:‏‎]+\s*(.+)$/);
    if (m) {
      const key = m[1].replace(/\s+/g, " ").trim();
      const value = m[2].trim();
      if (key && value && !seen.has(key)) {
        seen.add(key);
        out.push({ key, value });
      }
    }
  });

  // Tech specs table
  $("#productDetails_techSpec_section_1 tr, #productDetails_detailBullets_sections1 tr").each((_, el) => {
    const key = clean($(el).find("th").text());
    const value = clean($(el).find("td").text());
    if (key && value && !seen.has(key)) {
      seen.add(key);
      out.push({ key, value });
    }
  });

  return out;
}

function extractByline($: cheerio.CheerioAPI): string | null {
  const t = clean($("#bylineInfo").text());
  if (!t) return null;
  return t.replace(/^Brand:\s*/i, "").replace(/^Visit the\s+/i, "").replace(/\s+Store$/i, "") || null;
}

function pickAttr(attrs: AmazonAttribute[], keys: string[]): string | null {
  for (const k of keys) {
    const found = attrs.find((a) => a.key.toLowerCase() === k.toLowerCase());
    if (found) return found.value;
  }
  return null;
}

function mockProduct(asin: string, url: string): AmazonProduct {
  return {
    asin,
    url,
    title: `Sample Amazon Product (${asin})`,
    brand: "Sample Brand",
    priceUsd: 29.99,
    listPriceUsd: 39.99,
    currency: "USD",
    rating: 4.5,
    reviewCount: 1234,
    bullets: ["봇 차단으로 라이브 페치 실패", "수동 입력 또는 PA-API 사용 권장"],
    description:
      "Amazon's anti-bot protection blocked the live fetch. Edit fields manually, or wire up the Product Advertising API (PA-API) for reliable data.",
    images: [`https://m.media-amazon.com/images/I/placeholder-${asin}.jpg`],
    category: "Sample Category",
    categoryPath: ["Sample", "Sample Category"],
    attributes: [
      { key: "Brand", value: "Sample Brand" },
      { key: "Material", value: "Sample" },
    ],
    availability: "In Stock (mock)",
  };
}
