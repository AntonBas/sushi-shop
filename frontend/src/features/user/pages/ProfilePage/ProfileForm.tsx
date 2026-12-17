import { useState } from "react";
import { useAuth } from "@/context/useAuth";
import { useNotification } from "@/context/useNotification";
import { useApi } from "@/hooks/common/useApi";
import * as usersApi from "@/features/user/api/user";
import type { UserResponse } from "@/features/user/types/user";
import Button from "@/components/UI/Button/Button";
import Input from "@/components/UI/Input/Input";
import styles from "./ProfilePage.module.css";

export default function ProfileForm() {
  const { user, refreshUser } = useAuth();
  const { showNotification } = useNotification();
  const updateApi = useApi<UserResponse>();
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");

  const handleUpdateProfile = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    try {
      await updateApi.execute(() =>
        usersApi.updateProfile({
          name: name || undefined,
          phone: phone || undefined,
        }),
      );
      await refreshUser();
      showNotification("Profile updated", "success");
    } catch {
      return;
    }
  };

  return (
    <form onSubmit={(e) => void handleUpdateProfile(e)} className={styles.form}>
      <div className={styles.fieldReadonly}>
        <label htmlFor="profile-email" className={styles.label}>
          Email
        </label>
        <input
          id="profile-email"
          value={user?.email || ""}
          disabled
          className={styles.input}
        />
      </div>
      <Input
        label="Name"
        name="name"
        autoComplete="name"
        value={name}
        onChange={setName}
        placeholder="Your name"
      />
      <Input
        label="Phone"
        name="phone"
        autoComplete="tel"
        value={phone}
        onChange={setPhone}
        placeholder="+380991234567"
      />
      <Button type="submit" loading={updateApi.loading}>
        Save
      </Button>
    </form>
  );
}
