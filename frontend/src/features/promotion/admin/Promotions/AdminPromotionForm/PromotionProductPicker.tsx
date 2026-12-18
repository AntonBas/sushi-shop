import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { useProducts } from "@/features/product/hooks/useProducts";
import Loading from "@/components/UI/Loading/Loading";
import Pagination from "@/components/UI/Pagination/Pagination";
import { formatPrice } from "@/utils/formatPrice";
import styles from "./AdminPromotionForm.module.css";

interface PromotionProductPickerProps {
  selectedIds: number[];
  selectedNames: Record<number, string>;
  onToggle: (id: number, name: string) => void;
  onRemove: (id: number) => void;
}

export default function PromotionProductPicker({
  selectedIds,
  selectedNames,
  onToggle,
  onRemove,
}: PromotionProductPickerProps) {
  const { products, totalPages, loading, loadProducts } = useProducts();
  const [productSearch, setProductSearch] = useState("");
  const [debouncedProductSearch, setDebouncedProductSearch] = useState("");
  const productSearchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const [productPage, setProductPage] = useState(0);

  useEffect(() => {
    void loadProducts(productPage, {
      search: debouncedProductSearch || undefined,
      available: true,
    });
  }, [productPage, debouncedProductSearch, loadProducts]);

  useEffect(
    () => () => {
      if (productSearchDebounceRef.current)
        clearTimeout(productSearchDebounceRef.current);
    },
    [],
  );

  const handleProductSearchChange = (value: string) => {
    setProductSearch(value);
    setProductPage(0);
    if (productSearchDebounceRef.current)
      clearTimeout(productSearchDebounceRef.current);
    productSearchDebounceRef.current = setTimeout(
      () => setDebouncedProductSearch(value),
      300,
    );
  };

  return (
    <div className={styles.fieldGroup}>
      <span className={styles.label}>
        Products ({selectedIds.length} selected)
      </span>
      {selectedIds.length > 0 && (
        <div className={styles.selectedList}>
          {selectedIds.map((pid) => (
            <button
              type="button"
              key={pid}
              className={styles.selectedTag}
              onClick={() => onRemove(pid)}
              aria-label={`Remove ${selectedNames[pid] || `#${pid}`}`}
            >
              {selectedNames[pid] || `#${pid}`}
              <X size={12} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
      <div className={styles.searchBox}>
        <Search size={14} />
        <input
          type="text"
          placeholder="Search products..."
          aria-label="Search products"
          value={productSearch}
          onChange={(e) => handleProductSearchChange(e.target.value)}
        />
      </div>
      {loading ? (
        <Loading text="Loading products..." />
      ) : (
        <>
          <div className={styles.productList}>
            {products.map((product) => (
              <button
                key={product.id}
                type="button"
                onClick={() => onToggle(product.id, product.name)}
                className={`${styles.productItem} ${selectedIds.includes(product.id) ? styles.selected : ""}`}
              >
                <span>{product.name}</span>
                <span className={styles.productPrice}>
                  ₴{formatPrice(product.price)}
                </span>
              </button>
            ))}
          </div>
          {totalPages > 1 && (
            <Pagination
              currentPage={productPage}
              totalPages={totalPages}
              onPageChange={setProductPage}
            />
          )}
        </>
      )}
    </div>
  );
}
