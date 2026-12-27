import { locale } from "../../shared/i18n";
import { reactive } from "vue";
import { base } from "../../api";
export const store = reactive({
  storeName: "Ecobazar",
  currency: "",
  error: false,
});
let pending: Promise<void> | null;
export function updateStore({
  storeName,
  currency,
}: {
  storeName: string;
  currency: string;
}) {
  Object.assign(store, { storeName, currency, error: false });
}
export function loadSettings() {
  if (!pending)
    pending = fetch(base + "/settings", {
      cache: "no-store",
      headers: { "Accept-Language": locale.value },
      signal: AbortSignal.timeout(10000),
    })
      .then(async (response) => {
        const result = await response.json();
        if (
          !response.ok ||
          !result.storeName ||
          !/^[A-Z]{3}$/.test(result.currency)
        )
          throw Error("Invalid settings");
        updateStore(result);
      })
      .catch(() => {
        store.error = true;
      })
      .finally(() => {
        pending = null;
      });
  return pending;
}
export async function defaultCurrency() {
  if (!store.currency) await loadSettings();
  if (!store.currency)
    throw Error("Store currency unavailable. Retry settings.");
  return store.currency;
}
