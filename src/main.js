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
import { titles } from "./resources";
import "./style.css";
const routes = Object.keys(titles).map((key) => ({
  path: key === "dashboard" ? "/" : "/" + key,
  name: key,
  component:
    key === "dashboard"
      ? Dashboard
      : key === "inventory"
        ? Inventory
        : key === "promo-codes"
          ? PromoCodes
          : ["customers", "audit-logs", "staff"].includes(key)
            ? Directory
            : Records,
  props: key === "dashboard" ? false : { resource: key },
}));
routes.push({ path: "/:pathMatch(.*)*", redirect: "/" });
createApp(App)
  .use(createRouter({ history: createWebHashHistory(), routes }))
  .mount("#app");
