import { createApp } from "vue";
import { createRouter, createWebHashHistory } from "vue-router";
import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-600.css";
import App from "./App.vue";
import PromoCodes from "./PromoCodes.vue";
import Inventory from "./Inventory.vue";
import Dashboard from "./Dashboard.vue";
import Directory from "./Directory.vue";
import Records from "./Records.vue";
import { schemas, titles } from "./resources";
import "./style.css";
const routes = [];
for (const resource of Object.keys(titles)) {
  const path = resource === "dashboard" ? "/" : "/" + resource;
  const component =
    resource === "dashboard"
      ? Dashboard
      : resource === "inventory"
        ? Inventory
        : resource === "promo-codes"
          ? PromoCodes
          : ["customers", "audit-logs", "staff"].includes(resource)
            ? Directory
            : Records;
  const props =
    component === Records || component === Directory || component === PromoCodes
      ? { resource }
      : false;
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
      component,
      meta,
      props: { ...props, creating: true },
    });
  const name = resource + "-detail";
  routes.push({
    path: path + "/:id([a-zA-Z0-9_-]+)",
    name,
    component,
    meta,
    props: (route) => ({ ...props, id: route.params.id }),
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
createApp(App).use(router).mount("#app");
