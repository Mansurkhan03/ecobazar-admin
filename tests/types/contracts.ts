import type { getProduct } from "../../src/features/products/api";
import type { Page } from "../../src/shared/composables/usePagination";

type Product = Awaited<ReturnType<typeof getProduct>>;
// @ts-expect-error The variant API exposes stockQuantity.
export type InvalidStock = Product["variants"][number]["stock"];
// @ts-expect-error Pages expose total, not count.
export type InvalidCount = Page<Product>["count"];
