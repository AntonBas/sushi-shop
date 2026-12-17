import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AxiosError, AxiosHeaders } from "axios";
import Login from "./Login";
import { useAuth } from "@/context/useAuth";
import { useResendVerification } from "@/features/auth/hooks/useResendVerification";

vi.mock("@/context/useAuth");
vi.mock("@/features/auth/hooks/useResendVerification");

function axiosErrorWithMessage(message: string, code?: string) {
  return new AxiosError(
    "Request failed",
    "400",
    { headers: new AxiosHeaders() },
    {},
    {
      status: 400,
      statusText: "Bad Request",
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: { message, code },
    },
  );
}

function renderLogin() {
  return render(
    <MemoryRouter>
      <Login />
    </MemoryRouter>,
  );
}

describe("Login", () => {
  it.each([
    ["Please verify your email before login", "EMAIL_NOT_VERIFIED", 1],
    ["Invalid email or password", undefined, 0],
  ])(
    "offers to resend verification only when the email is unverified: %s",
    async (message, code, resendButtons) => {
      vi.mocked(useAuth).mockReturnValue({
        login: vi.fn().mockRejectedValue(axiosErrorWithMessage(message, code)),
      } as unknown as ReturnType<typeof useAuth>);
      vi.mocked(useResendVerification).mockReturnValue({
        resend: vi.fn(),
        syncStatus: vi.fn(),
        cooldown: 0,
        sending: false,
        message: "",
        messageType: null,
      } as unknown as ReturnType<typeof useResendVerification>);

      renderLogin();

      fireEvent.change(screen.getByLabelText("Email"), {
        target: { value: "anton@example.com" },
      });
      fireEvent.change(screen.getByLabelText("Password"), {
        target: { value: "password123" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Login" }));

      await waitFor(() =>
        expect(screen.getByText(message)).toBeInTheDocument(),
      );

      expect(
        screen.queryAllByRole("button", { name: /Resend verification email/ }),
      ).toHaveLength(resendButtons);
      expect(
        screen.getAllByRole("button", { name: "Continue with Google" }),
      ).toHaveLength(1);
    },
  );
});
