import { useState, useEffect, useRef } from "react";
import { useAdminOrders } from "@/features/order/hooks/useAdminOrders";
import { useOrderSocket } from "@/features/order/hooks/useOrderSocket";
import { useNotification } from "@/context/useNotification";
import * as ordersApi from "@/features/order/api/orders";
import { getErrorMessage } from "@/api/errorMessage";
import {
  pickAllowed,
  useDebouncedParamInput,
  useListSearchParams,
} from "@/hooks/common/useListSearchParams";
import Loading from "@/components/UI/Loading/Loading";
import Pagination from "@/components/UI/Pagination/Pagination";
import Button from "@/components/UI/Button/Button";
import Modal from "@/components/UI/Modal/Modal";
import { Search } from "lucide-react";
import type { OrderStatus } from "@/types/enums";
import {
  DELIVERY_METHODS,
  ORDER_STATUS_LABELS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
} from "@/types/enums";
import type { Client } from "@stomp/stompjs";
import OrderRow from "./OrderRow";
import styles from "./AdminOrdersPage.module.css";

export default function AdminOrdersPage() {
  const { orders, totalPages, loading, loadOrders } = useAdminOrders();
  const { showNotification } = useNotification();
  const [cancelOrderId, setCancelOrderId] = useState<number | null>(null);
  const { page, getParam, updateParams, setPage, keepPageInRange } =
    useListSearchParams();
  const statusFilter = pickAllowed(getParam("status"), ORDER_STATUSES);
  const deliveryFilter = pickAllowed(getParam("delivery"), DELIVERY_METHODS);
  const paymentFilter = pickAllowed(getParam("payment"), PAYMENT_METHODS);
  const debouncedSearch = getParam("search");
  const [search, handleSearchChange] = useDebouncedParamInput(
    debouncedSearch,
    (value) => updateParams({ search: value }, { replace: true }),
  );
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const toggleExpanded = (id: number) =>
    setExpandedId((current) => (current === id ? null : id));
  const filtersRef = useRef({
    page,
    statusFilter,
    deliveryFilter,
    paymentFilter,
    search: debouncedSearch,
  });

  useEffect(() => {
    filtersRef.current = {
      page,
      statusFilter,
      deliveryFilter,
      paymentFilter,
      search: debouncedSearch,
    };
  }, [page, statusFilter, deliveryFilter, paymentFilter, debouncedSearch]);

  useEffect(() => {
    void loadOrders(page, 12, {
      status: statusFilter || undefined,
      deliveryMethod: deliveryFilter || undefined,
      paymentMethod: paymentFilter || undefined,
      search: debouncedSearch || undefined,
    });
  }, [
    page,
    statusFilter,
    deliveryFilter,
    paymentFilter,
    debouncedSearch,
    loadOrders,
  ]);

  useOrderSocket((client: Client) => {
    client.subscribe("/topic/orders/new", () => {
      const f = filtersRef.current;
      void loadOrders(f.page, 12, {
        status: f.statusFilter || undefined,
        deliveryMethod: f.deliveryFilter || undefined,
        paymentMethod: f.paymentFilter || undefined,
        search: f.search || undefined,
      });
    });
  });

  const handleStatusChange = async (
    orderId: number,
    newStatus: OrderStatus,
  ) => {
    try {
      await ordersApi.updateOrderStatus(orderId, newStatus);
      showNotification(
        `Order #${orderId} → ${ORDER_STATUS_LABELS[newStatus]}`,
        "success",
      );
      void loadOrders(page, 12, {
        status: statusFilter || undefined,
        deliveryMethod: deliveryFilter || undefined,
        paymentMethod: paymentFilter || undefined,
        search: debouncedSearch || undefined,
      });
    } catch (err: unknown) {
      showNotification(
        getErrorMessage(err, "Failed to update status"),
        "error",
      );
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelOrderId) return;
    const orderId = cancelOrderId;
    setCancelOrderId(null);
    await handleStatusChange(orderId, "CANCELLED");
  };

  useEffect(() => {
    keepPageInRange(totalPages);
  }, [totalPages, keepPageInRange]);

  if (loading && orders.length === 0)
    return <Loading text="Loading orders..." />;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1>Orders</h1>
      </div>

      <div className={styles.filters}>
        <div className={styles.searchBox}>
          <Search size={16} />
          <input
            type="text"
            placeholder="Search customer or phone..."
            aria-label="Search orders by customer or phone"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => updateParams({ status: e.target.value })}
          className={styles.filterSelect}
          aria-label="Filter by status"
        >
          <option value="">All Statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {ORDER_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <select
          value={deliveryFilter}
          onChange={(e) => updateParams({ delivery: e.target.value })}
          className={styles.filterSelect}
          aria-label="Filter by delivery method"
        >
          <option value="">All Methods</option>
          <option value="DELIVERY">Delivery</option>
          <option value="PICKUP">Pickup</option>
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => updateParams({ payment: e.target.value })}
          className={styles.filterSelect}
          aria-label="Filter by payment method"
        >
          <option value="">All Payments</option>
          <option value="ONLINE">Online</option>
          <option value="ON_DELIVERY">On Delivery</option>
        </select>
      </div>

      {orders.length === 0 ? (
        <div className={styles.empty}>
          <h3>No orders found</h3>
        </div>
      ) : (
        <>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Customer</th>
                  <th>Method</th>
                  <th>Payment</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <OrderRow
                    key={order.id}
                    order={order}
                    expanded={expandedId === order.id}
                    onToggle={() => toggleExpanded(order.id)}
                    onStatusChange={(status) =>
                      void handleStatusChange(order.id, status)
                    }
                    onCancel={() => setCancelOrderId(order.id)}
                  />
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </>
      )}
      <Modal
        isOpen={!!cancelOrderId}
        onClose={() => setCancelOrderId(null)}
        title="Cancel Order"
      >
        <p>Are you sure you want to cancel order #{cancelOrderId}?</p>
        <div className={styles.modalActions}>
          <Button onClick={() => setCancelOrderId(null)} variant="secondary">
            Keep Order
          </Button>
          <Button onClick={() => void handleConfirmCancel()} variant="danger">
            Cancel Order
          </Button>
        </div>
      </Modal>
    </div>
  );
}
