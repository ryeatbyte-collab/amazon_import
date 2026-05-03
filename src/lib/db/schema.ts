import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  asin: text("asin").notNull(),
  amazonUrl: text("amazon_url").notNull(),
  titleEn: text("title_en").notNull(),
  titleKo: text("title_ko").notNull(),
  descriptionEn: text("description_en").notNull().default(""),
  descriptionKo: text("description_ko").notNull().default(""),
  brand: text("brand"),
  priceUsd: real("price_usd").notNull().default(0),
  listPriceUsd: real("list_price_usd"),
  priceKrw: integer("price_krw").notNull().default(0),
  marginPct: real("margin_pct").notNull().default(30),
  weightGrams: integer("weight_grams").notNull().default(500),
  images: text("images", { mode: "json" }).$type<string[]>().notNull().default(sql`('[]')`),
  bullets: text("bullets", { mode: "json" }).$type<string[]>().notNull().default(sql`('[]')`),
  attributes: text("attributes", { mode: "json" }).$type<{ key: string; value: string }[]>().notNull().default(sql`('[]')`),
  category: text("category"),
  categoryPath: text("category_path", { mode: "json" }).$type<string[]>().notNull().default(sql`('[]')`),
  rating: real("rating"),
  reviewCount: integer("review_count"),
  availability: text("availability"),
  fxRate: real("fx_rate").notNull().default(1380),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`),
});

export const listings = sqliteTable("listings", {
  id: text("id").primaryKey(),
  productId: text("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  platform: text("platform", { enum: ["naver", "coupang"] }).notNull(),
  status: text("status", { enum: ["pending", "submitted", "live", "failed"] }).notNull().default("pending"),
  externalId: text("external_id"),
  externalUrl: text("external_url"),
  errorMessage: text("error_message"),
  payload: text("payload", { mode: "json" }).$type<Record<string, unknown>>(),
  submittedAt: integer("submitted_at", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`),
});

export const settings = sqliteTable("settings", {
  platform: text("platform", { enum: ["naver", "coupang"] }).primaryKey(),
  config: text("config", { mode: "json" }).$type<Record<string, string>>().notNull().default(sql`('{}')`),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`),
});

export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type Listing = typeof listings.$inferSelect;
export type NewListing = typeof listings.$inferInsert;
export type Settings = typeof settings.$inferSelect;
