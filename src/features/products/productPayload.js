export function productPayload(id, form, images, variants) {
  const body = { ...form };
  body.imageIds = images.map((i) => i.id);
  if (id != null) delete body.stock;
  body.variants = variants.map((v) => ({
    id: v.id,
    isDefault: v.isDefault,
    sku: v.sku?.trim() || undefined,
    label: v.label?.trim() || undefined,
    price: v.isDefault ? undefined : v.price,
    stockQuantity: v.id || v.isDefault ? undefined : v.stockQuantity,
    lowStockThreshold: v.lowStockThreshold === "" ? null : v.lowStockThreshold,
    isActive: v.isActive,
  }));
  return body;
}
