import { Link } from "react-router-dom";
import { Star } from "lucide-react";
import { CATEGORY_DISPLAY } from "@/types/enums";
import type { ProductListResponse } from "@/features/product/types/product";
import { formatPrice } from "@/utils/formatPrice";
import { imageSet, optimizedImage } from "@/utils/optimizedImage";
import styles from "./ProductCard.module.css";

interface Props {
  product: ProductListResponse;
  eager?: boolean;
}

export default function ProductCard({ product, eager = false }: Props) {
  const image = product.mainImage || "/placeholder.svg";

  return (
    <Link to={`/products/${product.slug}`} className={styles.card}>
      <div className={styles.image}>
        <img
          src={optimizedImage(image, 480)}
          srcSet={imageSet(image, [320, 480, 640])}
          sizes="(max-width: 600px) 50vw, 300px"
          alt={product.name}
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : undefined}
        />
        {!product.available && (
          <span className={styles.badge}>Unavailable</span>
        )}
      </div>
      <div className={styles.info}>
        <h3>{product.name}</h3>
        <div className={styles.meta}>
          <span className={styles.category}>
            {CATEGORY_DISPLAY[product.category]}
          </span>
          {product.weight && (
            <span className={styles.weight}>
              {product.weight}
              {product.category === "DRINK" ? "ml" : "g"}
            </span>
          )}
          {product.pieces && (
            <span className={styles.pieces}>{product.pieces} pcs</span>
          )}
        </div>
        <div className={styles.priceRow}>
          {product.discountedPrice ? (
            <>
              <span className={styles.oldPrice}>
                {formatPrice(product.price)}₴
              </span>
              <span className={styles.price}>
                {formatPrice(product.discountedPrice)}₴
              </span>
            </>
          ) : (
            <span className={styles.price}>{formatPrice(product.price)}₴</span>
          )}
        </div>
        {product.averageRating && (
          <span className={styles.rating}>
            <Star size={14} fill="#fbbf24" stroke="#fbbf24" />
            {product.averageRating.toFixed(1)}
          </span>
        )}
      </div>
    </Link>
  );
}
