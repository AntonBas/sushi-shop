import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Tag, Clock, Menu as MenuIcon } from "lucide-react";
import { useApi } from "@/hooks/common/useApi";
import * as promotionsApi from "@/features/promotion/api/promotions";
import ProductCard from "@/features/product/components/ProductCard/ProductCard";
import Loading from "@/components/UI/Loading/Loading";
import NotFoundPage from "@/pages/NotFound/NotFoundPage";
import type { PromotionResponse } from "@/features/promotion/types/promotion";
import styles from "./PromotionPage.module.css";

export default function PromotionPage() {
  const { slug } = useParams<{ slug: string }>();
  const [now] = useState(Date.now);
  const {
    data: promotion,
    loading,
    errorStatus,
    run,
  } = useApi<PromotionResponse>();

  useEffect(() => {
    if (slug)
      void run(() => promotionsApi.getPromotionBySlug(slug), {
        silentStatuses: [404],
      });
  }, [slug, run]);

  if (loading) return <Loading text="Loading promotion..." />;
  if (errorStatus === 404) return <NotFoundPage />;
  if (!promotion) return null;

  const startsAt = new Date(promotion.startDate).getTime();
  const endsAt = new Date(promotion.endDate).getTime();
  const isRunning = promotion.active && startsAt <= now && now < endsAt;
  const isUpcoming = promotion.active && now < startsAt;
  const daysLeft = Math.ceil((endsAt - now) / (1000 * 60 * 60 * 24));
  const statusText = isRunning
    ? `${daysLeft} day${daysLeft !== 1 ? "s" : ""} left`
    : isUpcoming
      ? `Starts ${new Date(startsAt).toLocaleDateString("en-US", { day: "numeric", month: "long" })}`
      : "This promotion has ended";

  return (
    <div className={styles.page}>
      <div className={styles.breadcrumbs}>
        <Link to="/menu" className={styles.breadcrumbLink}>
          <MenuIcon size={14} /> Menu
        </Link>
        <span className={styles.separator}>/</span>
        <span className={styles.breadcrumb}>{promotion.title}</span>
      </div>

      <div className={styles.header}>
        <div className={styles.headerInfo}>
          <div className={styles.badge}>
            <Tag size={16} />
            <span>PROMOTION</span>
          </div>
          <h1 className={styles.title}>{promotion.title}</h1>
          {promotion.description && (
            <p className={styles.description}>{promotion.description}</p>
          )}
          <div className={styles.meta}>
            <span className={styles.daysLeft}>
              <Clock size={14} />
              {statusText}
            </span>
            <span className={styles.productCount}>
              {promotion.products.length} product
              {promotion.products.length !== 1 ? "s" : ""}
            </span>
          </div>
        </div>
        {isRunning && (
          <div className={styles.discountBadge}>
            <span className={styles.discountValue}>
              {promotion.discountPercent}%
            </span>
            <span className={styles.discountLabel}>OFF</span>
          </div>
        )}
      </div>

      <div className={styles.products}>
        {promotion.products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </div>
  );
}
