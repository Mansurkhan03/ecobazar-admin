import type { App } from "vue";
const version = import.meta.env.VITE_RELEASE;
const client = /^[a-f0-9]{7,40}$/.test(version || "") ? "admin@" + version : "";
export const releaseHeaders: Record<string, string> = client
  ? { "X-Shop-Release": client }
  : {};
let url = "";
let remaining = 10;
export function report(kind: "network" | "vue" | "error" | "rejection") {
  if (!url || remaining-- <= 0) return;
  void fetch(url, {
    method: "POST",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client, kind }),
  }).catch(() => {});
}
export function monitor(app: App, base: string) {
  if (!client || !base) return;
  url = base + "/telemetry";
  app.config.errorHandler = () => report("vue");
  window.addEventListener("error", () => report("error"));
  window.addEventListener("unhandledrejection", () => report("rejection"));
}
