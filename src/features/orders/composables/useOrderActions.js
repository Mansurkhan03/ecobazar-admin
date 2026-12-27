import { tr } from "../../../shared/i18n";
import { transitionOrder, updateReturn, submitRefund } from "../api";
export function useOrderActions({ record, busy, error, notice, run, refresh }) {
  async function recordRefund(body, requestKey) {
    if (busy.value) throw Error("Order update in progress.");
    busy.value = true;
    error.value = notice.value = "";
    try {
      const refund = await submitRefund(record.value.id, body, requestKey);
      if (!refund?.id) throw Error("Missing refund confirmation.");
    } finally {
      busy.value = false;
    }
  }
  async function saveAfterSale(path, method, body) {
    await run(async () => {
      await updateReturn(path, method, body);
      await refresh();
      notice.value = "Order updated.";
    });
  }
  async function action(value, changes = {}) {
    const r = record.value;
    if (busy.value || !confirm(tr("Confirm") + " " + tr(value) + "?")) return;
    await run(async () => {
      try {
        await transitionOrder(r, value, changes);
      } catch (e) {
        if (e.status === 409) {
          // A failed refresh must not leave stale actions available.
          record.value = null;
          await refresh();
          throw Error(
            "This record changed. Review the latest status before continuing.",
          );
        }
        throw e;
      }
      notice.value = "Status updated.";
      await refresh();
    });
  }
  return { recordRefund, saveAfterSale, action };
}
