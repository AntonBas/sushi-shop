import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ProductPage from "./ProductPage";

const mocks = vi.hoisted(() => ({
  products: {
    product: null as unknown,
    productLoading: false,
    productNotFound: false,
    getProductBySlug: vi.fn(),
  },
  addItem: vi.fn(),
  showNotification: vi.fn(),
}));

vi.mock("@/features/product/hooks/useProducts", () => ({
  useProducts: () => mocks.products,
}));
vi.mock("@/context/useCart", () => ({
  useCart: () => ({ addItem: mocks.addItem }),
}));
vi.mock("@/context/useNotification", () => ({
  useNotification: () => ({ showNotification: mocks.showNotification }),
}));
vi.mock("@/features/review/components/ReviewSection/ReviewSection", () => ({
  default: () => <p>reviews</p>,
}));
vi.mock(
  "@/features/product/components/RelatedProducts/RelatedProducts",
  () => ({
    default: () => <p>related</p>,
  }),
);
vi.mock("@/pages/NotFound/NotFoundPage", () => ({
  default: () => <p>not found page</p>,
}));
vi.mock("react-medium-image-zoom", () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));

const product = {
  id: 7,
  slug: "philadelphia",
  name: "Philadelphia",
  description: "Salmon and cheese",
  price: 200,
  discountedPrice: 150,
  discountPercent: 25,
  promotionTitle: "Weekend deal",
  category: "ROLL",
  images: [
    { id: 1, url: "https://example.com/a.jpg" },
    { id: 2, url: "https://example.com/b.jpg" },
  ],
  reviewCount: 3,
  averageRating: 4.5,
  available: true,
  weight: 250,
  pieces: 8,
};

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/menu/philadelphia"]}>
      <Routes>
        <Route path="/menu/:slug" element={<ProductPage />} />
      </Routes>
    </MemoryRouter>,
  );

const mainImage = () => screen.getByAltText("Philadelphia");

describe("ProductPage", () => {
  beforeEach(() => {
    mocks.products.product = product;
    mocks.products.productLoading = false;
    mocks.products.productNotFound = false;
    mocks.products.getProductBySlug.mockReset();
    mocks.addItem.mockReset();
    mocks.showNotification.mockReset();
  });

  it("loads the product by slug", () => {
    renderPage();

    expect(mocks.products.getProductBySlug).toHaveBeenCalledWith(
      "philadelphia",
    );
  });

  it("shows price, discount and details", () => {
    renderPage();

    expect(screen.getByText("-25%")).toBeInTheDocument();
    expect(screen.getByText("250g")).toBeInTheDocument();
    expect(screen.getByText("8 pieces")).toBeInTheDocument();
    expect(screen.getByText("Weekend deal")).toBeInTheDocument();
    expect(screen.getByText("(3 reviews)")).toBeInTheDocument();
    expect(screen.getByText("reviews")).toBeInTheDocument();
  });

  it("shows the not found page", () => {
    mocks.products.productNotFound = true;
    renderPage();

    expect(screen.getByText("not found page")).toBeInTheDocument();
  });

  it("renders nothing until the product arrives", () => {
    mocks.products.product = null;
    const { container } = renderPage();

    expect(container).toBeEmptyDOMElement();
  });

  it("adds the chosen quantity at the discounted price", async () => {
    renderPage();

    await userEvent.click(
      screen.getByRole("button", { name: "Increase quantity" }),
    );
    await userEvent.click(screen.getByRole("button", { name: /Add to Cart/ }));

    expect(mocks.addItem).toHaveBeenCalledWith({
      productId: 7,
      name: "Philadelphia",
      price: 150,
      quantity: 2,
      mainImage: "https://example.com/a.jpg",
    });
    expect(mocks.showNotification).toHaveBeenCalledWith(
      "Philadelphia added to cart",
      "success",
    );
  });

  it("never goes below one portion", async () => {
    renderPage();

    await userEvent.click(
      screen.getByRole("button", { name: "Decrease quantity" }),
    );

    expect(screen.getByText("1")).toBeInTheDocument();
  });

  it("does not sell an unavailable product", () => {
    mocks.products.product = { ...product, available: false };
    renderPage();

    expect(
      screen.getByRole("button", { name: "Currently unavailable" }),
    ).toBeDisabled();
  });

  it("switches images with arrows and thumbnails, wrapping around", async () => {
    renderPage();
    const next = screen.getByRole("button", { name: "Next image" });

    await userEvent.click(next);
    expect(mainImage().getAttribute("src")).toContain("b.jpg");

    await userEvent.click(next);
    expect(mainImage().getAttribute("src")).toContain("a.jpg");

    await userEvent.click(
      screen.getByRole("button", { name: "Previous image" }),
    );
    expect(mainImage().getAttribute("src")).toContain("b.jpg");

    await userEvent.click(screen.getByRole("button", { name: "View image 1" }));
    expect(mainImage().getAttribute("src")).toContain("a.jpg");
  });

  it("swipes between images", () => {
    renderPage();
    const wrapper = mainImage().closest("div") as HTMLElement;

    fireEvent.touchStart(wrapper, { touches: [{ clientX: 200, clientY: 0 }] });
    fireEvent.touchMove(wrapper, { touches: [{ clientX: 100, clientY: 0 }] });
    fireEvent.touchEnd(wrapper, {
      changedTouches: [{ clientX: 100, clientY: 0 }],
    });

    expect(mainImage().getAttribute("src")).toContain("b.jpg");
  });

  it("does not show arrows for a single image", () => {
    mocks.products.product = { ...product, images: [product.images[0]] };
    renderPage();

    expect(screen.queryByRole("button", { name: "Next image" })).toBeNull();
  });
});
