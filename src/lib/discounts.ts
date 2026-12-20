/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DiscountCategory, Saree } from "../types";

export function calculateDiscountedPrice(
  basePrice: number,
  category?: Pick<DiscountCategory, "discount_type" | "discount_value" | "is_active"> | null
): number {
  const safeBase = Math.max(0, Math.round(Number(basePrice) || 0));
  if (!category || !category.is_active) return safeBase;
  const val = Number(category.discount_value) || 0;
  if (val <= 0) return safeBase;
  if (category.discount_type === "percentage") {
    const pct = Math.min(val, 99);
    return Math.max(0, Math.round(safeBase * (1 - pct / 100)));
  }
  return Math.max(0, Math.round(safeBase - val));
}

/**
 * Inverse of calculateDiscountedPrice — derives the undiscounted original price
 * when the admin sets a target selling price under an active discount category.
 */
export function calculateOriginalPriceFromDiscounted(
  discountedPrice: number,
  category?: Pick<DiscountCategory, "discount_type" | "discount_value" | "is_active"> | null
): number | null {
  const safePrice = Math.max(0, Number(discountedPrice) || 0);
  if (!category || !category.is_active || safePrice <= 0) return null;
  const val = Number(category.discount_value) || 0;
  if (val <= 0) return null;
  if (category.discount_type === "percentage") {
    const pct = Math.min(val, 99);
    return Math.max(0, Math.round(safePrice / (1 - pct / 100)));
  }
  return Math.max(0, Math.round(safePrice + val));
}

export function formatOfferBadgeText(
  category: Pick<DiscountCategory, "badge_label" | "name" | "discount_type" | "discount_value">
): string {
  const label = (category.badge_label || category.name || "").trim();
  const val = Number(category.discount_value) || 0;
  if (val <= 0) return label;
  const formattedVal =
    category.discount_type === "percentage"
      ? `${val}% OFF`
      : `₹${Math.round(val).toLocaleString("en-IN")} OFF`;
  return label ? `${label} · ${formattedVal}` : formattedVal;
}

export interface OfferDisplay {
  hasDiscount: boolean;
  percent: number;
  label: string;
  badgeText: string;
  savings: number;
}

/**
 * Resolves the offer badge text, savings, and percent off ONLY when a saree
 * belongs to an active discount category (or has an explicit discountLabel)
 * and originalPrice is strictly greater than price.
 * Always reflects the single latest assigned category — never stacks offers.
 */
export function getSareeOfferDisplay(
  saree: Pick<Saree, "price" | "originalPrice" | "discountCategory" | "discountLabel"> & {
    original_price?: number | null;
  }
): OfferDisplay | null {
  const price = Number(saree.price ?? 0);
  const original = Number(saree.originalPrice ?? saree.original_price ?? 0);
  if (!Number.isFinite(original) || !Number.isFinite(price) || original <= price || price <= 0) {
    return null;
  }
  const savings = Math.round(original - price);
  const percent = Math.round((1 - price / original) * 100);
  if (percent <= 0) return null;

  const cat = saree.discountCategory;
  if (cat && cat.is_active) {
    const label = (cat.badge_label || cat.name || "").trim();
    if (!label) return null;
    return {
      hasDiscount: true,
      percent,
      label,
      badgeText: formatOfferBadgeText(cat),
      savings,
    };
  }

  const explicitLabel = (saree.discountLabel || "").trim();
  if (!explicitLabel) return null;
  return {
    hasDiscount: true,
    percent,
    label: explicitLabel,
    badgeText: `${explicitLabel} · ${percent}% OFF`,
    savings,
  };
}

/**
 * Derives a saree's true undiscounted base price so applying a new offer
 * always replaces the previous offer without compounding discounts.
 */
export function getSareeBasePrice(saree: {
  price?: number | string | null;
  original_price?: number | string | null;
  originalPrice?: number | string | null;
}): number {
  const price = Number(saree.price ?? 0);
  const original = Number(saree.original_price ?? saree.originalPrice ?? 0);
  if (Number.isFinite(original) && original > price) return Math.round(original);
  return Math.max(0, Math.round(price));
}
