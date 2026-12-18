import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as authApi from "@/features/auth/api/auth";
import ForgotPassword from "./ForgotPassword/ForgotPassword";
import ResetPassword from "./ResetPassword/ResetPassword";

vi.mock("@/features/auth/api/auth");

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/login" element={<p>login page</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe("ForgotPassword", () => {
  beforeEach(() => {
    vi.mocked(authApi.forgotPassword).mockReset().mockResolvedValue();
  });

  it("sends the instructions and confirms", async () => {
    renderAt("/forgot-password");

    await userEvent.type(screen.getByLabelText("Email"), "a@example.com");
    await userEvent.click(
      screen.getByRole("button", { name: "Send Reset Instructions" }),
    );

    expect(authApi.forgotPassword).toHaveBeenCalledWith({
      email: "a@example.com",
    });
    expect(await screen.findByText("Check your email")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Got It" }));
    expect(screen.queryByText("Check your email")).toBeNull();
  });

  it("shows a failure", async () => {
    vi.mocked(authApi.forgotPassword).mockRejectedValue(new Error("boom"));
    renderAt("/forgot-password");

    await userEvent.type(screen.getByLabelText("Email"), "a@example.com");
    await userEvent.click(
      screen.getByRole("button", { name: "Send Reset Instructions" }),
    );

    expect(
      await screen.findByText(/Something went wrong|boom/),
    ).toBeInTheDocument();
  });
});

describe("ResetPassword", () => {
  beforeEach(() => {
    vi.mocked(authApi.resetPassword).mockReset().mockResolvedValue();
  });

  it("rejects a link without a token", () => {
    renderAt("/reset-password");

    expect(screen.getByText("Invalid reset link")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Request a new one" }),
    ).toHaveAttribute("href", "/forgot-password");
  });

  it("changes the password and continues to login", async () => {
    renderAt("/reset-password?token=abc");

    await userEvent.type(screen.getByLabelText("New Password"), "NewPass123");
    await userEvent.type(
      screen.getByLabelText("Confirm Password"),
      "NewPass123",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Reset Password" }),
    );

    expect(authApi.resetPassword).toHaveBeenCalledWith({
      token: "abc",
      newPassword: "NewPass123",
      confirmPassword: "NewPass123",
    });
    await userEvent.click(
      await screen.findByRole("button", { name: "Go to Login" }),
    );
    expect(screen.getByText("login page")).toBeInTheDocument();
  });

  it("shows the server error", async () => {
    vi.mocked(authApi.resetPassword).mockRejectedValue(new Error("expired"));
    renderAt("/reset-password?token=abc");

    await userEvent.type(screen.getByLabelText("New Password"), "x");
    await userEvent.type(screen.getByLabelText("Confirm Password"), "x");
    await userEvent.click(
      screen.getByRole("button", { name: "Reset Password" }),
    );

    expect(
      await screen.findByText(/Something went wrong|expired/),
    ).toBeInTheDocument();
  });
});
