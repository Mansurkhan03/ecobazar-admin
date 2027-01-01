import { ref } from "vue";
const key = "ecobazar.admin.theme";
export const dark = ref(false);

function apply(value: string | null) {
  dark.value = value === "dark";
  document.documentElement.dataset.theme = dark.value ? "dark" : "light";
}
function restore() {
  try {
    apply(localStorage.getItem(key));
  } catch {
    apply(document.documentElement.dataset.theme ?? null);
  }
}
export function installTheme() {
  restore();
  window.addEventListener("storage", (event) => {
    if (event.key === key || event.key === null) restore();
  });
  window.addEventListener("pageshow", restore);
}
export function toggleTheme() {
  apply(dark.value ? "light" : "dark");
  try {
    localStorage.setItem(key, document.documentElement.dataset.theme!);
  } catch {
    // Keep the selected theme in memory when storage is unavailable.
  }
}
