import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MenuSection from "./MenuSection";

const products = vi.hoisted(() => ({
  products: [] as { id: number; name: string }[],
  totalPages: 1,
  loading: false,
  loadMoreProducts: vi.fn(),
}));

vi.mock("@/features/product/hooks/useProducts", () => ({
  useProducts: () => products,
}));
vi.mock("@/features/product/components/ProductCard/ProductCard", () => ({
  default: ({ product }: { product: { name: string } }) => (
    <p>card {product.name}</p>
  ),
}));

const renderMenu = (url = "/menu") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <MenuSection />
    </MemoryRouter>,
  );

describe("MenuSection", () => {
  beforeEach(() => {
    products.products = [
      { id: 1, name: "Philadelphia" },
      { id: 2, name: "California" },
    ];
    products.totalPages = 1;
    products.loading = false;
    products.loadMoreProducts.mockReset().mockResolvedValue(undefined);
  });

  it("loads the first page and lists the products", () => {
    renderMenu();

    expect(products.loadMoreProducts).toHaveBeenCalledWith(0, {
      search: undefined,
      category: undefined,
      sort: undefined,
    });
    expect(screen.getByText("card Philadelphia")).toBeInTheDocument();
    expect(screen.getByText("card California")).toBeInTheDocument();
  });

  it("reads the filters from the url", () => {
    renderMenu("/menu?category=DRINK&sort=price,asc&search=cola");

    expect(products.loadMoreProducts).toHaveBeenCalledWith(0, {
      search: "cola",
      category: "DRINK",
      sort: "price,asc",
    });
    expect(screen.getByLabelText("Sort products")).toHaveValue("price,asc");
  });

  it("ignores an unknown category in the url", () => {
    renderMenu("/menu?category=NONSENSE");

    expect(products.loadMoreProducts).toHaveBeenCalledWith(
      0,
      expect.objectContaining({ category: undefined }),
    );
  });

  it("reloads when a category is chosen", async () => {
    renderMenu();

    await userEvent.click(screen.getByRole("button", { name: "Drink" }));

    expect(products.loadMoreProducts).toHaveBeenLastCalledWith(
      0,
      expect.objectContaining({ category: "DRINK" }),
    );
  });

  it("reloads when the sort changes", async () => {
    renderMenu();

    await userEvent.selectOptions(
      screen.getByLabelText("Sort products"),
      "price,desc",
    );

    expect(products.loadMoreProducts).toHaveBeenLastCalledWith(
      0,
      expect.objectContaining({ sort: "price,desc" }),
    );
  });

  it("says when nothing matches", () => {
    products.products = [];
    renderMenu();

    expect(screen.getByText("No products found")).toBeInTheDocument();
  });

  it("shows the spinner on the first load", () => {
    products.loading = true;
    renderMenu();

    expect(screen.getByText("Loading menu...")).toBeInTheDocument();
  });

  it("loads the next page on demand", async () => {
    products.totalPages = 3;
    renderMenu();

    await userEvent.click(screen.getByRole("button", { name: "Load More" }));

    expect(products.loadMoreProducts).toHaveBeenLastCalledWith(
      1,
      expect.any(Object),
    );
  });
});
