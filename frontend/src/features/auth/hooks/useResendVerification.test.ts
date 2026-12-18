import { act, renderHook } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as authApi from "@/features/auth/api/auth";
import { useResendVerification } from "./useResendVerification";

vi.mock("@/features/auth/api/auth");

const tooManyRequests = (retryAfter?: string) =>
  new AxiosError(
    "Too many",
    "429",
    { headers: new AxiosHeaders() },
    {},
    {
      status: 429,
      statusText: "",
      headers: retryAfter ? { "retry-after": retryAfter } : {},
      config: { headers: new AxiosHeaders() },
      data: { message: "Too many requests" },
    },
  );

describe("useResendVerification", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.mocked(authApi.resendVerification).mockReset();
    vi.mocked(authApi.getResendVerificationStatus).mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("sends the email and starts the server cooldown", async () => {
    vi.mocked(authApi.resendVerification).mockResolvedValue({
      cooldownSeconds: 30,
    } as never);
    const { result } = renderHook(() => useResendVerification());

    await act(() => result.current.resend("a@example.com"));

    expect(result.current.messageType).toBe("success");
    expect(result.current.cooldown).toBe(30);
  });

  it("counts the cooldown down", async () => {
    vi.mocked(authApi.resendVerification).mockResolvedValue({
      cooldownSeconds: 3,
    } as never);
    const { result } = renderHook(() => useResendVerification());
    await act(() => result.current.resend("a@example.com"));

    await act(() => vi.advanceTimersByTimeAsync(2100));

    expect(result.current.cooldown).toBe(1);
  });

  it("does nothing during the cooldown or without an email", async () => {
    const { result } = renderHook(() => useResendVerification(10));

    await act(() => result.current.resend("a@example.com"));
    await act(() => result.current.resend(""));

    expect(authApi.resendVerification).not.toHaveBeenCalled();
  });

  it("uses Retry-After when rate limited", async () => {
    vi.mocked(authApi.resendVerification).mockRejectedValue(
      tooManyRequests("45"),
    );
    const { result } = renderHook(() => useResendVerification());

    await act(() => result.current.resend("a@example.com"));

    expect(result.current.messageType).toBe("error");
    expect(result.current.cooldown).toBe(45);
  });

  it("falls back to a minute without Retry-After", async () => {
    vi.mocked(authApi.resendVerification).mockRejectedValue(tooManyRequests());
    const { result } = renderHook(() => useResendVerification());

    await act(() => result.current.resend("a@example.com"));

    expect(result.current.cooldown).toBe(60);
  });

  it("shows other failures without a cooldown", async () => {
    vi.mocked(authApi.resendVerification).mockRejectedValue(
      new Error("Mail down"),
    );
    const { result } = renderHook(() => useResendVerification());

    await act(() => result.current.resend("a@example.com"));

    expect(result.current.message).not.toBe("");
    expect(result.current.cooldown).toBe(0);
  });

  it("syncs the cooldown and ignores a failed sync", async () => {
    vi.mocked(authApi.getResendVerificationStatus)
      .mockResolvedValueOnce({ cooldownSeconds: 20 } as never)
      .mockRejectedValueOnce(new Error("down"));
    const { result } = renderHook(() => useResendVerification());

    await act(() => result.current.syncStatus("a@example.com"));
    expect(result.current.cooldown).toBe(20);

    await act(() => result.current.syncStatus("a@example.com"));
    expect(result.current.cooldown).toBe(20);
  });
});
