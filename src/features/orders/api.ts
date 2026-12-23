import type { OrderDetail, OrderReceipt } from "./order.types";
import { itemPath, request } from "../../api";
export const getOrder = (id: number | string) =>
  request<OrderDetail>(itemPath("orders", id));
export const transitionOrder = (
  order: OrderDetail,
  transition: string,
  changes: Record<string, unknown>,
) =>
  request<OrderReceipt>(itemPath("orders", order.id) + "/transitions", "POST", {
    ...changes,
    transition,
    version: order.version,
  });
export const submitRefund = (id: number | string, body: unknown, key: string) =>
  request(itemPath("orders", id) + "/refunds", "POST", body, key);
export const updateReturn = (path: string, method: string, body: unknown) =>
  request(path, method, body);
