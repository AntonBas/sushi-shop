import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as ordersApi from "@/features/order/api/orders";
import AdminOrdersPage from "./AdminOrdersPage";

vi.mock("@/features/order/api/orders");

const hook = vi.hoisted(() => ({
  orders: [] as unknown[],
  totalPages: 1,
  loading: false,
  loadOrders: vi.fn(),
}));
const notify = vi.hoisted(() => ({ showNotification: vi.fn() }));

vi.mock("@/features/order/hooks/useAdminOrders", () => ({
  useAdminOrders: () => hook,
}));
vi.mock("@/features/order/hooks/useOrderSocket", () => ({
  useOrderSocket: vi.fn(),
}));
vi.mock("@/context/useNotification", () => ({
  useNotification: () => notify,
}));

const order = {
  id: 11,
  customerName: "Anna",
  userEmail: "anna@example.com",
  phone: "+380991234567",
  deliveryMethod: "DELIVERY",
  paymentMethod: "ON_DELIVERY",
  paymentStatus: "PENDING",
  status: "NEW",
  totalAmount: 300,
  createdAt: "2030-01-01T10:00:00",
  refundStatus: null,
  items: [],
};

const renderPage = (url = "/admin/orders") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <AdminOrdersPage />
    </MemoryRouter>,
  );

describe("AdminOrdersPage", () => {
  beforeEach(() => {
    hook.orders = [order];
    hook.totalPages = 1;
    hook.loading = false;
    hook.loadOrders.mockReset().mockResolvedValue(undefined);
    notify.showNotification.mockReset();
    vi.mocked(ordersApi.updateOrderStatus)
      .mockReset()
      .mockResolvedValue(undefined as never);
  });

  it("loads orders with the filters from the url", () => {
    renderPage(
      "/admin/orders?status=NEW&delivery=PICKUP&payment=ONLINE&search=anna",
    );

    expect(hook.loadOrders).toHaveBeenCalledWith(0, 12, {
      status: "NEW",
      deliveryMethod: "PICKUP",
      paymentMethod: "ONLINE",
      search: "anna",
    });
  });

  it("says when there are no orders", () => {
    hook.orders = [];
    renderPage();

    expect(screen.getByText("No orders found")).toBeInTheDocument();
  });

  it("shows the spinner on the first load", () => {
    hook.orders = [];
    hook.loading = true;
    renderPage();

    expect(screen.getByText("Loading orders...")).toBeInTheDocument();
  });

  it("reloads when a filter changes", async () => {
    renderPage();

    await userEvent.selectOptions(
      screen.getByLabelText("Filter by status"),
      "CONFIRMED",
    );

    expect(hook.loadOrders).toHaveBeenLastCalledWith(
      0,
      12,
      expect.objectContaining({ status: "CONFIRMED" }),
    );
  });

  it("moves an order to the next status and refreshes", async () => {
    renderPage();
    hook.loadOrders.mockClear();

    await userEvent.click(screen.getByRole("button", { name: "Confirmed" }));

    expect(ordersApi.updateOrderStatus).toHaveBeenCalledWith(11, "CONFIRMED");
    expect(notify.showNotification).toHaveBeenCalledWith(
      "Order #11 → Confirmed",
      "success",
    );
    expect(hook.loadOrders).toHaveBeenCalled();
  });

  it("reports a failed status change", async () => {
    vi.mocked(ordersApi.updateOrderStatus).mockRejectedValue(new Error("no"));
    renderPage();

    await userEvent.click(screen.getByRole("button", { name: "Confirmed" }));

    expect(notify.showNotification).toHaveBeenCalledWith(
      expect.any(String),
      "error",
    );
  });

  it("cancels only after confirmation", async () => {
    renderPage();

    await userEvent.click(screen.getByRole("button", { name: "Cancelled" }));
    expect(ordersApi.updateOrderStatus).not.toHaveBeenCalled();
    expect(
      screen.getByText("Are you sure you want to cancel order #11?"),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Cancel Order" }));

    expect(ordersApi.updateOrderStatus).toHaveBeenCalledWith(11, "CANCELLED");
  });

  it("keeps the order when the cancellation is declined", async () => {
    renderPage();

    await userEvent.click(screen.getByRole("button", { name: "Cancelled" }));
    await userEvent.click(screen.getByRole("button", { name: "Keep Order" }));

    expect(ordersApi.updateOrderStatus).not.toHaveBeenCalled();
  });

  it("expands the details of an order", async () => {
    renderPage();

    await userEvent.click(
      screen.getByRole("button", { name: /Order #11 details/ }),
    );

    expect(screen.getByText("anna@example.com")).toBeInTheDocument();
  });
});
