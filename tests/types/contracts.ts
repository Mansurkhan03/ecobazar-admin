import type { getProduct } from "../../src/features/products/api";
import type { Page } from "../../src/shared/composables/usePagination";
import type { getOrder } from "../../src/features/orders/api";

type Product = Awaited<ReturnType<typeof getProduct>>;
// @ts-expect-error The variant API exposes stockQuantity.
export type InvalidStock = Product["variants"][number]["stock"];
// @ts-expect-error Pages expose total, not count.
export type InvalidCount = Page<Product>["count"];

type Detail = Awaited<ReturnType<typeof getOrder>>;
type RequiredList<T extends unknown[]> = T;
// @ts-expect-error Only staff with payment permissions receive transactions.
export type UncheckedPayments = RequiredList<Detail["transactions"]>;
// @ts-expect-error Admin products expose categoryId instead of a public category name.
export type PublicCategory = Product["category"];
