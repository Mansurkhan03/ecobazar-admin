import { ref, onMounted } from "vue";
import { useEditor } from "../../../shared/composables/useEditor";
import { getCategories, saveProduct } from "../api";
import { productPayload } from "../productPayload";
import { useProductMedia } from "./useProductMedia";
import type {
  CategoryOption,
  VariantDraft,
  ProductRecord,
  StockResult,
} from "../product.types";
export function useProductForm(
  record: ProductRecord,
  emit: (event: "saved") => void,
) {
  const options = ref<CategoryOption[]>([]);
  const { images, upload, move } = useProductMedia(record);
  const variants = ref<VariantDraft[]>(
    record.variants?.map((v) => ({ ...v })) ?? [
      { isDefault: true, isActive: true },
    ],
  );

  const editor = useEditor("products", record, emit, (form) =>
    productPayload(record.id, form, images.value, variants.value),
  );
  const { form, run, save } = editor;
  onMounted(() =>
    run(async () => {
      options.value = await getCategories();
    }),
  );
  function addVariant() {
    variants.value.push({
      isActive: true,
      price: form.value.price ?? "",
      stockQuantity: 0,
    });
  }
  function updateStock(v: VariantDraft, result: StockResult) {
    v.stockQuantity = result.stockQuantity;
    if (v.isDefault) form.value.stock = result.stockQuantity;
  }

  return {
    ...editor,
    options,
    images,
    variants,
    addVariant,
    updateStock,
    move,
    uploadFiles: (files: File[]) => run(() => upload(files)),
    submit: () => save((body) => saveProduct(record.id, body)),
  };
}
