import { tr } from "../../shared/i18n";
import { reactive, ref, computed, type Ref } from "vue";
import { session, clear, request } from "../../api";
import { requestError } from "../../shared/requestError";
import { useUnsavedChanges } from "../../shared/composables/useUnsavedChanges";
import type { Staff } from "./directory.types";
import { roles } from "./roles";

export function useRoleDrafts(enabled: boolean, busy: Ref<boolean>) {
  const message = ref("");
  const drafts = reactive(new Map<number, string[]>());
  const saving = ref(false);
  const saveError = ref("");

  if (enabled)
    useUnsavedChanges(
      computed(() => drafts.size > 0),
      saving,
    );

  function selectedRoles(row: Staff) {
    return drafts.get(row.id) ?? row.roles;
  }
  function setDraft(row: Staff, selected: string[]) {
    if (
      selected.length === row.roles.length &&
      selected.every((role) => row.roles.includes(role))
    ) {
      drafts.delete(row.id);
    } else {
      drafts.set(row.id, selected);
    }
  }
  function toggleRole(row: Staff, role: string, checked: boolean) {
    const selected = selectedRoles(row);
    setDraft(
      row,
      checked ? [...selected, role] : selected.filter((key) => key !== role),
    );
    saveError.value = message.value = "";
  }

  async function save(row: Staff) {
    const selected = drafts.get(row.id);
    if (saving.value || busy.value || !selected) return;
    const access =
      selected.map((key) => tr(roles[key])).join(", ") || tr("customer only");
    const ownAccount = row.id === session.user?.id;
    const warning = ownAccount
      ? " " +
        tr(
          "You will be signed out and any other unsaved changes will be discarded.",
        )
      : "";
    if (
      !confirm(
        tr("Change access for") +
          " " +
          row.email +
          " → " +
          access +
          "?" +
          warning,
      )
    )
      return;
    saving.value = true;
    saveError.value = message.value = "";
    try {
      await request("/admin/staff/" + row.id + "/roles", "PATCH", {
        roles: selected,
      });
      row.roles = selected;
      drafts.delete(row.id);
      if (ownAccount) {
        clear();
        return;
      }
      message.value = tr("Saved access for") + " " + row.email;
    } catch (e) {
      saveError.value = requestError(e).message;
    } finally {
      saving.value = false;
    }
  }

  function reconcile(rows: Staff[]) {
    for (const row of rows) {
      row.roles = row.roles.filter((key) => Object.hasOwn(roles, key));
      const current = drafts.get(row.id);
      if (current) setDraft(row, current);
    }
  }
  return { drafts, saving, message, saveError, save, toggleRole, reconcile };
}
