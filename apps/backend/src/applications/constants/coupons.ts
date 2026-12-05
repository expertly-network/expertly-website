interface CouponDefinition {
  discountType: 'full_waiver' | 'percentage' | 'fixed_amount';
  /** Percentage (0-100) for 'percentage', cents for 'fixed_amount'. Unused for 'full_waiver'. */
  value?: number;
}

export const FOUNDING_COUPON_CODE = 'LAUNCH100';

// Coupon codes and their discounts.
const COUPONS: Record<string, CouponDefinition> = {
  [FOUNDING_COUPON_CODE]: { discountType: 'full_waiver' },
};

export type CouponResult = { valid: true; discountAmountCents: number } | { valid: false };

export function applyCoupon(code: string | undefined, listPriceCents: number): CouponResult {
  if (!code) return { valid: true, discountAmountCents: 0 };

  const def = COUPONS[code.trim().toUpperCase()];
  if (!def) return { valid: false };

  if (def.discountType === 'full_waiver') {
    return { valid: true, discountAmountCents: listPriceCents };
  }
  if (def.discountType === 'percentage') {
    return { valid: true, discountAmountCents: Math.round(listPriceCents * (def.value! / 100)) };
  }
  // fixed_amount, clamped to the list price.
  return { valid: true, discountAmountCents: Math.min(def.value!, listPriceCents) };
}
