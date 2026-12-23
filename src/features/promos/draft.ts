import type { Schemas } from "../../shared/api/types";
export type Promo = Schemas["PromoCode"];
export const dates = { startsAt: "Starts", expiresAt: "Expires" };
export const limits = {
  minCartTotal: "Minimum subtotal (minor units)",
  usageLimit: "Global limit",
  perCustomerLimit: "Per customer",
};

function utc(value?: number | null) {
  return value == null ? "" : new Date(value * 1000).toISOString().slice(0, 19);
}
function timestamp(value: string) {
  return value ? Date.parse(value + "Z") / 1000 : null;
}
function optional(value?: number | "" | null) {
  return value === "" ? null : (value ?? null);
}
type NumericKey = keyof typeof limits | "maxDiscountAmount" | "discountValue";
export type Draft = Partial<Omit<Promo, NumericKey | keyof typeof dates>> &
  Partial<Record<NumericKey, number | "" | null>> &
  Record<keyof typeof dates, string>;
export function createDraft(row?: Promo): Draft {
  return {
    discountType: "percentage",
    isActive: true,
    ...row,
    startsAt: utc(row?.startsAt),
    expiresAt: utc(row?.expiresAt),
  };
}
export function payload(draft: Draft) {
  const { code, discountType, discountValue, isActive, maxDiscountAmount } =
    draft;
  return {
    code,
    discountType,
    discountValue,
    isActive,
    maxDiscountAmount:
      discountType === "percentage" ? optional(maxDiscountAmount) : null,
    minCartTotal: optional(draft.minCartTotal),
    usageLimit: optional(draft.usageLimit),
    perCustomerLimit: optional(draft.perCustomerLimit),
    startsAt: timestamp(draft.startsAt),
    expiresAt: timestamp(draft.expiresAt),
  };
}
