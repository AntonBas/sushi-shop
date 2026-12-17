import { useEffect } from "react";
import { useProducts } from "@/features/product/hooks/useProducts";
import ProductCard from "@/features/product/components/ProductCard/ProductCard";
import styles from "./RelatedProducts.module.css";

interface Props {
  productId: number;
}

export default function RelatedProducts({ productId }: Props) {
  const { related, loadRelated, loading } = useProducts();

  useEffect(() => {
    void loadRelated(productId);
  }, [productId, loadRelated]);

  if (loading || related.length === 0) return null;

  return (
    <div className={styles.section}>
      <h2 className={styles.title}>You May Also Like</h2>
      <div className={styles.grid}>
        {related.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </div>
  );
}
