import { base } from "./api";
import { monitor } from "./shared/monitoring";
import { installLocale } from "./shared/i18n";
import { installTheme } from "./shared/theme";
import { createApp, ref } from "vue";
import { createRouter, createWebHashHistory } from "vue-router";
import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-600.css";
import App from "./App.vue";
import { schemas, titles } from "./resources";
import "./style.css";
const PromoCodes = () => import("./PromoCodes.vue");
const Inventory = () => import("./Inventory.vue");
const Dashboard = () => import("./Dashboard.vue");
const Directory = () => import("./Directory.vue");
const Records = () => import("./shared/components/Records.vue");
const routes = [];
const lists = {
  dashboard: Dashboard,
  inventory: Inventory,
  homepage: () => import("./features/home/HomeManager.vue"),
  news: () => import("./features/home/HomeManager.vue"),
  testimonials: () => import("./features/home/HomeManager.vue"),
  media: () => import("./shared/media/MediaLibrary.vue"),
  "promo-codes": PromoCodes,
  customers: Directory,
  "audit-logs": Directory,
  staff: Directory,
  orders: () => import("./features/orders/OrderListPage.vue"),
  returns: () => import("./features/orders/ReturnsPage.vue"),
};
const details = {
  orders: () => import("./features/orders/OrderDetailPage.vue"),
  products: () => import("./features/products/ProductEditorPage.vue"),
};
for (const resource of Object.keys(titles)) {
  const path = resource === "dashboard" ? "/" : "/" + resource;
  const component = lists[resource] ?? Records;
  const props = [Records, Directory, PromoCodes].includes(component)
    ? { resource }
    : false;
  const detail = details[resource] ?? component;
  const meta = { resource };
  const list = { path, name: resource, component, props, meta };
  routes.push(list);
  const editable =
    (schemas[resource] && resource !== "settings") || component === PromoCodes;
  if (!editable && !["orders", "reviews"].includes(resource)) continue;

  if (editable)
    routes.push({
      path: path + "/new",
      name: resource + "-new",
      component: detail,
      meta,
      props: details[resource] ? false : { ...props, creating: true },
    });
  const name = resource + "-detail";
  routes.push({
    path: path + "/:id([a-zA-Z0-9_-]+)",
    name,
    component: detail,
    meta,
    props: (route) => ({
      ...(details[resource] ? {} : props),
      id: route.params.id,
    }),
  });
}
routes.push({ path: "/:pathMatch(.*)*", redirect: "/" });
const router = createRouter({ history: createWebHashHistory(), routes });
router.beforeEach((to) => {
  const name = to.name + "-detail";
  const { id, ...query } = to.query;
  if (
    router.hasRoute(name) &&
    typeof id === "string" &&
    /^[a-zA-Z0-9_-]+$/.test(id) &&
    id !== "new"
  )
    return { name, params: { id }, query, replace: true };
});
installTheme();
const loadFailed = ref(false);
router.onError((error) => {
  if (
    /dynamically imported module|module script|loading chunk/i.test(
      error.message,
    )
  )
    loadFailed.value = true;
  else console.error(error);
});
router.afterEach((_to, _from, failure) => {
  if (!failure) loadFailed.value = false;
});
if (import.meta.hot)
  import.meta.hot.on("vite:ws:disconnect", () => {
    loadFailed.value = true;
  });
const app = createApp(App);
app.provide("loadFailed", loadFailed);
monitor(app, base);
installLocale(app).then(() => app.use(router).mount("#app"));
