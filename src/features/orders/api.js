import { itemPath, request } from "../../api";
export const getOrder = (id) => request(itemPath("orders", id));
export const transitionOrder = (order, transition, changes) =>
  request(itemPath("orders", order.id) + "/transitions", "POST", {
    ...changes,
    transition,
    version: order.version,
  });
export const submitRefund = (id, body, key) =>
  request(itemPath("orders", id) + "/refunds", "POST", body, key);
export const updateReturn = (path, method, body) => request(path, method, body);
