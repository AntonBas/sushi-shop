import type { OrderResponse } from "@/features/order/types/order";
import { getStatusFlow } from "@/features/order/utils/orderStatusFlow";
import {
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  REFUND_STATUS_LABELS,
  type OrderStatus,
} from "@/types/enums";
import { formatPrice } from "@/utils/formatPrice";
import { optimizedImage } from "@/utils/optimizedImage";
import styles from "./AdminOrdersPage.module.css";

interface OrderRowProps {
  order: OrderResponse;
  expanded: boolean;
  onToggle: () => void;
  onStatusChange: (status: OrderStatus) => void;
  onCancel: () => void;
}

export default function OrderRow({
  order,
  expanded,
  onToggle,
  onStatusChange,
  onCancel,
}: OrderRowProps) {
  return (
    <>
      <tr className={styles.orderRow} onClick={() => onToggle()}>
        <td data-label="ID">
          <button
            type="button"
            className={styles.expandBtn}
            aria-expanded={expanded}
            aria-controls={`order-details-${order.id}`}
            aria-label={`Order #${order.id} details`}
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
          >
            #{order.id}
          </button>
        </td>
        <td data-label="Customer">{order.customerName}</td>
        <td data-label="Method">
          {order.deliveryMethod === "DELIVERY" ? "Delivery" : "Pickup"}
        </td>
        <td data-label="Payment">
          {PAYMENT_STATUS_LABELS[order.paymentStatus] || order.paymentStatus}
          {order.refundStatus &&
            ` · ${REFUND_STATUS_LABELS[order.refundStatus]}`}
        </td>
        <td data-label="Total">{formatPrice(order.totalAmount)}₴</td>
        <td data-label="Status">
          <span
            className={styles.statusBadge}
            style={{
              background: ORDER_STATUS_COLORS[order.status],
            }}
          >
            {ORDER_STATUS_LABELS[order.status]}
          </span>
        </td>
        <td data-label="Actions">
          <div className={styles.actions}>
            {getStatusFlow(order).map((nextStatus) => (
              <button
                key={nextStatus}
                onClick={(e) => {
                  e.stopPropagation();
                  if (nextStatus === "CANCELLED") {
                    onCancel();
                  } else {
                    onStatusChange(nextStatus);
                  }
                }}
                className={styles.actionBtn}
                style={{
                  background: ORDER_STATUS_COLORS[nextStatus],
                }}
              >
                {ORDER_STATUS_LABELS[nextStatus]}
              </button>
            ))}
          </div>
        </td>
      </tr>
      {expanded && (
        <tr id={`order-details-${order.id}`} className={styles.expandedRow}>
          <td colSpan={7}>
            <div className={styles.expandedContent}>
              <div className={styles.detailRow}>
                <span>Email:</span>
                <span>{order.userEmail}</span>
              </div>
              <div className={styles.detailRow}>
                <span>Phone:</span>
                <span>{order.phone}</span>
              </div>
              {order.address?.city && (
                <div className={styles.detailRow}>
                  <span>Address:</span>
                  <span>
                    {order.address.city}, {order.address.street}{" "}
                    {order.address.house}
                    {order.address.apartment
                      ? `, apt. ${order.address.apartment}`
                      : ""}
                  </span>
                </div>
              )}
              <div className={styles.itemsList}>
                {order.items.map((item) => (
                  <div key={item.productId} className={styles.itemRow}>
                    {item.mainImage && (
                      <img
                        src={optimizedImage(item.mainImage, 160)}
                        alt={item.productName}
                        className={styles.itemImage}
                        loading="lazy"
                      />
                    )}
                    <span>
                      {item.productName} × {item.quantity}
                    </span>
                    <span>{formatPrice(item.unitPrice * item.quantity)}₴</span>
                  </div>
                ))}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
