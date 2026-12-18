import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Register from "./Register";

const register = vi.hoisted(() => vi.fn());

vi.mock("@/context/useAuth", () => ({
  useAuth: () => ({ register }),
}));

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/register"]}>
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email" element={<p>verify page</p>} />
      </Routes>
    </MemoryRouter>,
  );

const fill = (label: string, value: string) =>
  userEvent.type(screen.getByLabelText(label), value);

const fillRequired = async () => {
  await fill("Name", "Anna Koval");
  await fill("Email", "anna@example.com");
  await fill("Phone", "+380991234567");
  await fill("Password", "Secret123");
  await fill("Confirm Password", "Secret123");
};

const submit = () =>
  userEvent.click(screen.getByRole("button", { name: "Create Account" }));

describe("Register", () => {
  beforeEach(() => {
    register.mockReset();
  });

  it("shows what is missing and does not send the form", async () => {
    renderPage();

    await submit();

    expect(screen.getByText("Name is required")).toBeInTheDocument();
    expect(screen.getByText("Email is required")).toBeInTheDocument();
    expect(register).not.toHaveBeenCalled();
  });

  it("registers without an address and moves on to verification", async () => {
    register.mockResolvedValue(undefined);
    renderPage();
    await fillRequired();

    await submit();

    expect(register).toHaveBeenCalledWith({
      name: "Anna Koval",
      email: "anna@example.com",
      phone: "+380991234567",
      password: "Secret123",
      confirmPassword: "Secret123",
      address: undefined,
    });
    expect(await screen.findByText("verify page")).toBeInTheDocument();
  });

  it("opens the address block when it is incomplete", async () => {
    renderPage();
    await fillRequired();
    await userEvent.click(screen.getByText(/Delivery Address/));
    await fill("City", "Lviv");

    await submit();

    expect(screen.getByLabelText("Street")).toBeInTheDocument();
    expect(screen.getByText(/[Ss]treet.*required/i)).toBeInTheDocument();
    expect(register).not.toHaveBeenCalled();
  });

  it("shows the server error", async () => {
    register.mockRejectedValue(new Error("Email already registered"));
    renderPage();
    await fillRequired();

    await submit();

    expect(
      await screen.findByText(/Registration failed|already registered/),
    ).toBeInTheDocument();
  });
});
