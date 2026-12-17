import api from "@/api/client";
import type {
  LoginRequest,
  RegisterRequest,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  AuthResponse,
  ResendVerificationResponse,
} from "@/features/auth/types/auth";

export const login = async (data: LoginRequest): Promise<AuthResponse> => {
  const { data: res } = await api.post<AuthResponse>("/auth/login", data);
  return res;
};

export const register = async (
  data: RegisterRequest,
): Promise<AuthResponse> => {
  const { data: res } = await api.post<AuthResponse>("/auth/register", data);
  return res;
};

export const exchangeOAuth2Code = async (
  code: string,
): Promise<AuthResponse> => {
  const { data: res } = await api.post<AuthResponse>("/auth/oauth2/exchange", {
    code,
  });
  return res;
};

export const logout = async (): Promise<void> => {
  await api.post("/auth/logout");
};

export const issueWsTicket = async (): Promise<string> => {
  const { data } = await api.get<string>("/auth/ws-ticket");
  return data;
};

export const verifyEmail = async (token: string): Promise<void> => {
  await api.get("/auth/verify", { params: { token } });
};

export const resendVerification = async (
  email: string,
): Promise<ResendVerificationResponse> => {
  const { data } = await api.post<ResendVerificationResponse>(
    "/auth/resend-verification",
    { email },
  );
  return data;
};

export const getResendVerificationStatus = async (
  email: string,
): Promise<ResendVerificationResponse> => {
  const { data } = await api.get<ResendVerificationResponse>(
    "/auth/resend-verification/status",
    { params: { email } },
  );
  return data;
};

export const forgotPassword = async (
  data: ForgotPasswordRequest,
): Promise<void> => {
  await api.post("/auth/password/forgot", data);
};

export const resetPassword = async (
  data: ResetPasswordRequest,
): Promise<void> => {
  await api.post("/auth/password/reset", data);
};
