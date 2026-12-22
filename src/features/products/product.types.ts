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
