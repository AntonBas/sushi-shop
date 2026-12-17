import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/useAuth";
import { useNotification } from "@/context/useNotification";
import { useApi } from "@/hooks/common/useApi";
import * as usersApi from "@/features/user/api/user";
import Button from "@/components/UI/Button/Button";
import Input from "@/components/UI/Input/Input";
import styles from "./ProfilePage.module.css";

export default function SecuritySection() {
  const { user, refreshUser } = useAuth();
  const { showNotification } = useNotification();
  const passwordApi = useApi<void>();
  const emailApi = useApi<void>();
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");

  const handleRequestEmailChange = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    try {
      await emailApi.execute(() =>
        usersApi.requestEmailChange({
          newEmail,
          currentPassword: user?.hasPassword ? emailPassword : undefined,
        }),
      );
    } catch {
      return;
    }
    await refreshUser();
    setNewEmail("");
    setEmailPassword("");
    showNotification(`Confirmation link sent to ${newEmail}`, "success");
  };

  const handleChangePassword = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      showNotification("New passwords do not match", "error");
      return;
    }
    try {
      await passwordApi.execute(() =>
        usersApi.changePassword({ oldPassword, newPassword }),
      );
    } catch {
      return;
    }
    setOldPassword("");
    setNewPassword("");
    setConfirmPassword("");
    showNotification("Password changed", "success");
  };

  return (
    <>
      <h2 className={styles.sectionTitle}>Change Password</h2>
      {user?.hasPassword ? (
        <form
          onSubmit={(e) => void handleChangePassword(e)}
          className={styles.form}
        >
          <Input
            label="Current Password"
            name="currentPassword"
            autoComplete="current-password"
            type="password"
            value={oldPassword}
            onChange={setOldPassword}
            placeholder="••••••••"
          />
          <Input
            label="New Password"
            name="newPassword"
            autoComplete="new-password"
            type="password"
            value={newPassword}
            onChange={setNewPassword}
            placeholder="Min 8 characters"
          />
          <Input
            label="Confirm New Password"
            name="confirmPassword"
            autoComplete="new-password"
            type="password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder="Repeat new password"
          />
          <Button type="submit" loading={passwordApi.loading}>
            Change Password
          </Button>
        </form>
      ) : (
        <p className={styles.pendingNotice}>
          This account signs in with Google and has no password yet.{" "}
          <Link to="/forgot-password">Set a password</Link> to also sign in with
          email.
        </p>
      )}

      <h2 className={styles.sectionTitle}>Change Email</h2>
      <form
        onSubmit={(e) => void handleRequestEmailChange(e)}
        className={styles.form}
      >
        {user?.pendingEmail && (
          <p className={styles.pendingNotice}>
            Confirmation pending for <strong>{user.pendingEmail}</strong>. Check
            your inbox to complete the change.
          </p>
        )}
        <Input
          label="New Email"
          name="newEmail"
          autoComplete="email"
          type="email"
          value={newEmail}
          onChange={setNewEmail}
          placeholder="new@example.com"
        />
        {user?.hasPassword && (
          <Input
            label="Current Password"
            name="emailCurrentPassword"
            autoComplete="current-password"
            type="password"
            value={emailPassword}
            onChange={setEmailPassword}
            placeholder="••••••••"
          />
        )}
        <Button
          type="submit"
          loading={emailApi.loading}
          disabled={!newEmail || (user?.hasPassword === true && !emailPassword)}
        >
          Send Confirmation Link
        </Button>
      </form>
    </>
  );
}
