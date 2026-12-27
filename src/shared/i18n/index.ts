import { ref, shallowRef, type App } from "vue";

type Locale = "en" | "uz" | "ru";
const key = "ecobazar.locale";
export const locale = ref<Locale>("en");
const translate = shallowRef<(value: string) => string>((value) => value);
export function tr(value: unknown): string {
  return translate.value(String(value ?? ""));
}
// Some Chromium distributions omit Uzbek ICU data. Keep decimal commas
// and grouped thousands even on these builds, without changing currency.
const uzNumbers =
  new Intl.NumberFormat("uz").format(1.5) === "1,5" ? "uz" : "ru";
function numericLocale() {
  return locale.value === "uz" ? uzNumbers : locale.value;
}
export function formatMoney(minor: number, currency: string) {
  const formatter = new Intl.NumberFormat(numericLocale(), {
    style: "currency",
    currency,
    ...(locale.value === "uz" ? { currencyDisplay: "code" as const } : {}),
  });
  const { maximumFractionDigits = 2 } = formatter.resolvedOptions();
  const formatted = formatter.format(minor / 10 ** maximumFractionDigits);
  return locale.value === "uz" && currency === "UZS"
    ? formatted.replace("UZS", "soʻm")
    : formatted;
}
export function number(value: unknown) {
  return typeof value === "number"
    ? value.toLocaleString(numericLocale())
    : String(value ?? "");
}
export function date(value: number | string, time = false) {
  // Calendar dates from analytics have no time zone. Parse them as local days.
  const parsed = new Date(
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? value + "T00:00:00"
      : value,
  );
  if (!Number.isFinite(parsed.getTime())) return "—";
  if (locale.value === "uz") {
    const months = "yan fev mar apr may iyn iyl avg sen okt noy dek".split(" ");
    const clock = time
      ? " " + parsed.toLocaleTimeString("en-GB", { timeStyle: "short" })
      : "";
    return (
      parsed.getDate() +
      " " +
      months[parsed.getMonth()] +
      " " +
      parsed.getFullYear() +
      clock
    );
  }
  return new Intl.DateTimeFormat(locale.value, {
    dateStyle: "medium",
    ...(time ? { timeStyle: "short" } : {}),
  }).format(parsed);
}
const translations = new Map<Locale, (text: string) => string>([
  ["en", (text) => text],
]);
let generation = 0;
export async function selectLanguage(value: string, persist = true) {
  const next = value === "uz" || value === "ru" ? value : "en";
  const current = ++generation;
  let lookup = translations.get(next);
  if (!lookup) {
    try {
      const [{ createI18n }, { default: dict }] = await Promise.all([
        import("vue-i18n"),
        next === "ru" ? import("./ru.json") : import("./uz.json"),
      ]);
      // Plain text functions avoid runtime compilation and treat punctuation literally.
      const messages = Object.fromEntries(
        Object.entries(dict).map(([source, translation]) => [
          source,
          () => translation,
        ]),
      );
      const { global: composer } = createI18n({
        legacy: false,
        locale: next,
        fallbackLocale: false,
        messages: { [next]: messages },
        messageResolver: (obj, path) =>
          Object.hasOwn(obj as object, path)
            ? (obj as Record<string, () => string>)[path]
            : null,
      });
      lookup = (text) =>
        Object.hasOwn(messages, text) ? composer.t(text) : text;
      translations.set(next, lookup);
    } catch {
      if (current === generation) await selectLanguage("en", false);
      return;
    }
  }
  if (current !== generation) return;
  translate.value = lookup;
  locale.value = next;
  document.documentElement.lang = next;
  if (persist)
    try {
      localStorage.setItem(key, next);
    } catch {
      /* Storage may be disabled. */
    }
}
export async function installLocale(app: App) {
  Object.assign(app.config.globalProperties, {
    $tr: tr,
    $num: number,
    $date: date,
  });
  let saved = null;
  try {
    saved = localStorage.getItem(key);
  } catch {
    /* Use English for this session. */
  }
  await selectLanguage(saved || "en", false);
}
declare module "vue" {
  interface ComponentCustomProperties {
    $tr: typeof tr;
    $num: typeof number;
    $date: typeof date;
  }
}
