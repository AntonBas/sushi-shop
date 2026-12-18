import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminSidebar from "./AdminSidebar";

const auth = vi.hoisted(() => ({ isAdmin: true }));

vi.mock("@/context/useAuth", () => ({
  useAuth: () => ({ isAdmin: auth.isAdmin }),
}));

const renderSidebar = (isMobile: boolean, isOpen = true) => {
  const onClose = vi.fn();
  render(
    <MemoryRouter initialEntries={["/admin/orders"]}>
      <AdminSidebar isOpen={isOpen} isMobile={isMobile} onClose={onClose} />
    </MemoryRouter>,
  );
  return onClose;
};

describe("AdminSidebar", () => {
  beforeEach(() => {
    auth.isAdmin = true;
  });

  it("shows every section to an admin", () => {
    renderSidebar(false);

    for (const label of ["Products", "Orders", "Promotions", "Users"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByText("Audit Logs")).toBeInTheDocument();
  });

  it("shows only orders to a courier", () => {
    auth.isAdmin = false;
    renderSidebar(false);

    expect(screen.getByText("Orders")).toBeInTheDocument();
    expect(screen.queryByText("Products")).toBeNull();
    expect(screen.queryByText("Users")).toBeNull();
  });

  it("closes on a link click only on mobile", async () => {
    const mobileClose = renderSidebar(true);
    await userEvent.click(screen.getByText("Products"));
    expect(mobileClose).toHaveBeenCalled();
  });

  it("keeps open after a link click on desktop", async () => {
    const desktopClose = renderSidebar(false);
    await userEvent.click(screen.getByText("Products"));
    expect(desktopClose).not.toHaveBeenCalled();
  });

  it("closes on Escape and locks page scroll while open on mobile", () => {
    const onClose = renderSidebar(true);

    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(document, { key: "Escape" });

    expect(onClose).toHaveBeenCalled();
  });

  it("closes when the overlay is tapped", () => {
    const onClose = renderSidebar(true);

    fireEvent.click(screen.getByRole("presentation"));

    expect(onClose).toHaveBeenCalled();
  });

  it("ignores a drag that ends on the overlay", () => {
    const onClose = renderSidebar(true);
    const overlay = screen.getByRole("presentation");

    fireEvent.touchStart(overlay, { touches: [{ clientX: 0, clientY: 0 }] });
    fireEvent.touchMove(overlay, { touches: [{ clientX: 50, clientY: 0 }] });
    fireEvent.click(overlay);

    expect(onClose).not.toHaveBeenCalled();
  });
});
