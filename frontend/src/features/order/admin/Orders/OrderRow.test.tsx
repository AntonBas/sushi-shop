import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { OrderResponse } from "@/features/order/types/order";
import OrderRow from "./OrderRow";

const order: OrderResponse = {
  id: 42,
  customerName: "Anna",
  userEmail: "anna@example.com",
  phone: "+380991234567",
  address: { city: "Lviv", street: "Rynok", house: "1", apartment: "5" },
  deliveryMethod: "DELIVERY",
  paymentMethod: "ON_DELIVERY",
  paymentStatus: "PENDING",
  status: "NEW",
  totalAmount: 500,
  createdAt: "2030-01-01T10:00:00",
  refundStatus: null,
  items: [
    {
      productId: 1,
      productName: "Philadelphia",
      quantity: 2,
      unitPrice: 250,
      mainImage: null,
    } as OrderResponse["items"][number],
  ],
};

const renderRow = (
  overrides: Partial<React.ComponentProps<typeof OrderRow>> = {},
) => {
  const props = {
    order,
    expanded: false,
    onToggle: vi.fn(),
    onStatusChange: vi.fn(),
    onCancel: vi.fn(),
    ...overrides,
  };
  render(
    <table>
      <tbody>
        <OrderRow {...props} />
      </tbody>
    </table>,
  );
  return props;
};

describe("OrderRow", () => {
  it("shows the customer, delivery and total", () => {
    renderRow();

    expect(screen.getByText("Anna")).toBeInTheDocument();
    expect(screen.getByText("Delivery")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /#42/ })).toBeInTheDocument();
  });

  it("toggles the details from the id button", async () => {
    const { onToggle } = renderRow();

    await userEvent.click(screen.getByRole("button", { name: /#42/ }));

    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("offers only the next valid statuses", () => {
    renderRow();

    expect(screen.getByRole("button", { name: "Confirmed" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Cancelled" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Delivered" })).toBeNull();
  });

  it("moves the order forward without toggling the row", async () => {
    const { onStatusChange, onToggle } = renderRow();

    await userEvent.click(screen.getByRole("button", { name: "Confirmed" }));

    expect(onStatusChange).toHaveBeenCalledWith("CONFIRMED");
    expect(onToggle).not.toHaveBeenCalled();
  });

  it("asks for confirmation before cancelling", async () => {
    const { onCancel, onStatusChange } = renderRow();

    await userEvent.click(screen.getByRole("button", { name: "Cancelled" }));

    expect(onCancel).toHaveBeenCalled();
    expect(onStatusChange).not.toHaveBeenCalled();
  });

  it("shows contact details and items when expanded", () => {
    renderRow({ expanded: true });

    expect(screen.getByText("anna@example.com")).toBeInTheDocument();
    expect(screen.getByText(/Lviv, Rynok 1, apt\. 5/)).toBeInTheDocument();
    expect(screen.getByText(/Philadelphia × 2/)).toBeInTheDocument();
  });
});
