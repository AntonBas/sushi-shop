import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as authApi from "@/features/auth/api/auth";
import * as usersApi from "@/features/user/api/user";
import EmailVerification from "./EmailVerification/EmailVerification";
import VerifyEmailChange from "./VerifyEmailChange/VerifyEmailChange";

vi.mock("@/features/auth/api/auth");
vi.mock("@/features/user/api/user");

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/verify-email" element={<EmailVerification />} />
        <Route path="/verify-email-change" element={<VerifyEmailChange />} />
        <Route path="/login" element={<p>login page</p>} />
        <Route path="/profile" element={<p>profile page</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe("EmailVerification", () => {
  beforeEach(() => {
    vi.mocked(authApi.verifyEmail).mockReset().mockResolvedValue();
    vi.mocked(authApi.getResendVerificationStatus)
      .mockReset()
      .mockResolvedValue({ cooldownSeconds: 0 } as never);
    vi.mocked(authApi.resendVerification)
      .mockReset()
      .mockResolvedValue({ cooldownSeconds: 30 } as never);
  });

  it("confirms the email from the link", async () => {
    renderAt("/verify-email?token=abc");

    expect(await screen.findByText("Email Verified!")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Go to Login" }));
    expect(screen.getByText("login page")).toBeInTheDocument();
  });

  it("explains an expired link and offers a new one", async () => {
    vi.mocked(authApi.verifyEmail).mockRejectedValue(new Error("expired"));
    renderAt("/verify-email?token=abc");

    expect(await screen.findByText("Verification Failed")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Resend verification email" }),
    ).toBeDisabled();
  });

  it("asks to check the mailbox after registration and resends", async () => {
    renderAt("/verify-email?email=a%40example.com");

    expect(await screen.findByText("Check your email")).toBeInTheDocument();
    expect(authApi.getResendVerificationStatus).toHaveBeenCalledWith(
      "a@example.com",
    );
    await userEvent.click(
      await screen.findByRole("button", { name: /Resend|Resend in/ }),
    );
  });
});

describe("VerifyEmailChange", () => {
  beforeEach(() => {
    vi.mocked(usersApi.confirmEmailChange).mockReset();
  });

  it("shows the new email after confirmation", async () => {
    vi.mocked(usersApi.confirmEmailChange).mockResolvedValue({
      email: "new@example.com",
    } as never);
    renderAt("/verify-email-change?token=abc");

    expect(await screen.findByText("Email Changed!")).toBeInTheDocument();
    expect(screen.getByText("new@example.com")).toBeInTheDocument();
  });

  it("explains a failed confirmation and returns to the profile", async () => {
    vi.mocked(usersApi.confirmEmailChange).mockRejectedValue(new Error("bad"));
    renderAt("/verify-email-change?token=abc");

    expect(await screen.findByText("Confirmation Failed")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Back to Profile" }),
    );
    expect(screen.getByText("profile page")).toBeInTheDocument();
  });

  it("fails without a token", () => {
    renderAt("/verify-email-change");

    expect(screen.getByText("Confirmation Failed")).toBeInTheDocument();
    expect(usersApi.confirmEmailChange).not.toHaveBeenCalled();
  });
});
