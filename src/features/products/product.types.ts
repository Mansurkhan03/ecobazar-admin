export interface Variant {
  id: number;
  productId: number;
  sku: string;
  label: string;
  unit: string;
  price: number;
  stockQuantity: number;
  lowStockThreshold: number | null;
  isActive: boolean;
  isDefault: boolean;
  sortOrder: number;
}
import type { EditorRecord } from "../../resources";
export interface ProductImage {
  id: number;
  url: string;
}
export interface CategoryOption {
  id: number;
  name: string;
}
export interface ProductRecord extends EditorRecord {
  images?: ProductImage[];
  variants?: Variant[];
}
export type VariantDraft = Omit<
  Partial<Variant>,
  "lowStockThreshold" | "price" | "stockQuantity"
> & {
  lowStockThreshold?: number | "" | null;
  price?: number | "";
  stockQuantity?: number | "";
};
export type StockResult = Pick<Variant, "stockQuantity">;
