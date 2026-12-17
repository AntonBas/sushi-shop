import api from "@/api/client";
import type {
  UserResponse,
  UpdateUserRequest,
  ChangePasswordRequest,
  ChangeEmailRequest,
} from "@/features/user/types/user";

export const getMe = async (): Promise<UserResponse> => {
  const { data } = await api.get<UserResponse>("/users/me", {
    skipAuthRedirect: true,
  });
  return data;
};

export const updateProfile = async (
  data: UpdateUserRequest,
): Promise<UserResponse> => {
  const { data: res } = await api.put<UserResponse>("/users/me", data);
  return res;
};

export const clearAddress = async (): Promise<UserResponse> => {
  const { data } = await api.delete<UserResponse>("/users/me/address");
  return data;
};

export const changePassword = async (
  data: ChangePasswordRequest,
): Promise<void> => {
  await api.put("/users/me/password", data);
};

export const requestEmailChange = async (
  data: ChangeEmailRequest,
): Promise<void> => {
  await api.post("/auth/email-change", data);
};

export const confirmEmailChange = async (
  token: string,
): Promise<UserResponse> => {
  const { data } = await api.get<UserResponse>("/auth/email-change/confirm", {
    params: { token },
  });
  return data;
};
