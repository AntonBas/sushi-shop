import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as productsApi from "@/features/product/api/products";
import AdminProductsPage from "./AdminProductsPage";

vi.mock("@/features/product/api/products");

const hook = vi.hoisted(() => ({
  products: [] as unknown[],
  totalPages: 1,
  loading: false,
  loadProducts: vi.fn(),
}));
const notify = vi.hoisted(() => ({ showNotification: vi.fn() }));

vi.mock("@/features/product/hooks/useProducts", () => ({
  useProducts: () => hook,
}));
vi.mock("@/context/useNotification", () => ({
  useNotification: () => notify,
}));

const product = (overrides = {}) => ({
  id: 1,
  name: "Philadelphia",
  category: "ROLL",
  price: 200,
  weight: 250,
  pieces: 8,
  available: true,
  mainImage: null,
  ...overrides,
});

const Where = () => <p>at {useLocation().pathname}</p>;

const renderPage = (url = "/admin/products") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/admin/products" element={<AdminProductsPage />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );

describe("AdminProductsPage", () => {
  beforeEach(() => {
    hook.products = [
      product(),
      product({
        id: 2,
        name: "Cola",
        category: "DRINK",
        weight: 500,
        pieces: null,
        available: false,
      }),
    ];
    hook.totalPages = 1;
    hook.loading = false;
    hook.loadProducts.mockReset().mockResolvedValue(undefined);
    notify.showNotification.mockReset();
    vi.mocked(productsApi.deleteProduct).mockReset().mockResolvedValue();
    vi.mocked(productsApi.toggleProduct)
      .mockReset()
      .mockResolvedValue(undefined as never);
  });

  it("loads the first page with the filters from the url", () => {
    renderPage("/admin/products?category=DRINK&available=true&search=cola");

    expect(hook.loadProducts).toHaveBeenCalledWith(0, {
      search: "cola",
      category: "DRINK",
      available: true,
    });
  });

  it("lists the products with units by category", () => {
    renderPage();

    expect(screen.getByText("250g")).toBeInTheDocument();
    expect(screen.getByText("500ml")).toBeInTheDocument();
    expect(screen.getByText("8 pcs")).toBeInTheDocument();
  });

  it("invites to add the first product when empty", () => {
    hook.products = [];
    renderPage();

    expect(screen.getByText("No products found")).toBeInTheDocument();
  });

  it("opens the form to add and edit", async () => {
    renderPage();

    await userEvent.click(
      screen.getAllByRole("button", { name: "Add Product" })[0],
    );
    expect(screen.getByText("at /admin/products/new")).toBeInTheDocument();
  });

  it("opens the edit form for a product", async () => {
    renderPage();

    await userEvent.click(
      screen.getByRole("button", { name: "Edit Philadelphia" }),
    );

    expect(screen.getByText("at /admin/products/1/edit")).toBeInTheDocument();
  });

  it("toggles availability and reloads", async () => {
    renderPage();
    hook.loadProducts.mockClear();

    await userEvent.click(
      screen.getByRole("button", { name: "Mark unavailable: Philadelphia" }),
    );

    expect(productsApi.toggleProduct).toHaveBeenCalledWith(1);
    expect(notify.showNotification).toHaveBeenCalledWith(
      "Product status updated",
      "success",
    );
    expect(hook.loadProducts).toHaveBeenCalled();
  });

  it("reports a failed toggle", async () => {
    vi.mocked(productsApi.toggleProduct).mockRejectedValue(new Error("no"));
    renderPage();

    await userEvent.click(
      screen.getByRole("button", { name: "Mark unavailable: Philadelphia" }),
    );

    expect(notify.showNotification).toHaveBeenCalledWith(
      expect.any(String),
      "error",
    );
  });

  it("asks before deleting a product", async () => {
    renderPage();

    await userEvent.click(
      screen.getByRole("button", { name: "Delete Philadelphia" }),
    );
    const dialog = screen.getByText(/Are you sure you want to delete/);
    expect(dialog).toHaveTextContent("Philadelphia");
    await userEvent.click(
      within(dialog.parentElement as HTMLElement).getByRole("button", {
        name: "Delete",
      }),
    );

    expect(productsApi.deleteProduct).toHaveBeenCalledWith(1);
    expect(notify.showNotification).toHaveBeenCalledWith(
      "Product deleted",
      "success",
    );
  });

  it("shows the spinner on the first load", () => {
    hook.products = [];
    hook.loading = true;
    renderPage();

    expect(screen.getByText("Loading products...")).toBeInTheDocument();
  });
});
