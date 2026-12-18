import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as usersApi from "@/features/user/api/user";
import type { UserResponse } from "@/features/user/types/user";
import ProfilePage from "./ProfilePage";

vi.mock("@/features/user/api/user");

const mocks = vi.hoisted(() => ({
  refreshUser: vi.fn(),
  showNotification: vi.fn(),
}));

const user: UserResponse = {
  id: 1,
  name: "Anna",
  email: "anna@example.com",
  phone: "+380991234567",
  userRole: "CUSTOMER",
  hasPassword: true,
  address: { city: "Lviv", street: "Rynok", house: "1" },
};

const auth = vi.hoisted(() => ({ user: null as unknown }));

vi.mock("@/context/useAuth", () => ({
  useAuth: () => ({ user: auth.user, refreshUser: mocks.refreshUser }),
}));
vi.mock("@/context/useNotification", () => ({
  useNotification: () => ({ showNotification: mocks.showNotification }),
}));

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <ProfilePage />
    </MemoryRouter>,
  );

describe("ProfilePage", () => {
  beforeEach(() => {
    vi.mocked(usersApi.updateProfile).mockReset().mockResolvedValue(user);
    vi.mocked(usersApi.clearAddress).mockReset().mockResolvedValue(user);
    vi.mocked(usersApi.changePassword).mockReset().mockResolvedValue();
    mocks.refreshUser.mockReset().mockResolvedValue(undefined);
    mocks.showNotification.mockReset();
    auth.user = user;
  });

  it("saves the changed name", async () => {
    renderAt("/profile");

    const name = screen.getByLabelText("Name");
    await userEvent.clear(name);
    await userEvent.type(name, "Anna K");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(usersApi.updateProfile).toHaveBeenCalledWith({
      name: "Anna K",
      phone: "+380991234567",
    });
    expect(mocks.showNotification).toHaveBeenCalledWith(
      "Profile updated",
      "success",
    );
  });

  it("requires city, street and house for an address", async () => {
    renderAt("/profile/address");

    await userEvent.clear(screen.getByLabelText("City"));
    await userEvent.click(screen.getByRole("button", { name: "Save Address" }));

    expect(usersApi.updateProfile).not.toHaveBeenCalled();
    expect(mocks.showNotification).toHaveBeenCalledWith(
      "City, street and house are required",
      "error",
    );
  });

  it("removes the saved address", async () => {
    renderAt("/profile/address");

    await userEvent.click(
      screen.getByRole("button", { name: "Remove Address" }),
    );

    expect(usersApi.clearAddress).toHaveBeenCalled();
    expect(mocks.showNotification).toHaveBeenCalledWith(
      "Address removed",
      "success",
    );
  });

  it("does not change a password when the confirmation differs", async () => {
    renderAt("/profile/security");

    await userEvent.type(
      screen.getAllByLabelText("Current Password")[0],
      "Old12345",
    );
    await userEvent.type(screen.getByLabelText("New Password"), "New12345");
    await userEvent.type(
      screen.getByLabelText("Confirm New Password"),
      "Other12345",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Change Password" }),
    );

    expect(usersApi.changePassword).not.toHaveBeenCalled();
    expect(mocks.showNotification).toHaveBeenCalledWith(
      "New passwords do not match",
      "error",
    );
  });

  it("offers a Google-only account to set a password", () => {
    auth.user = { ...user, hasPassword: false };
    renderAt("/profile/security");

    expect(screen.getByText(/signs in with Google/)).toBeInTheDocument();
  });
});
