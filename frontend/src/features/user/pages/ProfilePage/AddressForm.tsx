import { useState } from "react";
import { useAuth } from "@/context/useAuth";
import { useNotification } from "@/context/useNotification";
import { useApi } from "@/hooks/common/useApi";
import * as usersApi from "@/features/user/api/user";
import type { UserResponse } from "@/features/user/types/user";
import Button from "@/components/UI/Button/Button";
import Input from "@/components/UI/Input/Input";
import styles from "./ProfilePage.module.css";

export default function AddressForm() {
  const { user, refreshUser } = useAuth();
  const { showNotification } = useNotification();
  const updateApi = useApi<UserResponse>();
  const [city, setCity] = useState(user?.address?.city ?? "");
  const [street, setStreet] = useState(user?.address?.street ?? "");
  const [house, setHouse] = useState(user?.address?.house ?? "");
  const [apartment, setApartment] = useState(user?.address?.apartment ?? "");

  const handleUpdateAddress = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!city.trim() || !street.trim() || !house.trim()) {
      showNotification("City, street and house are required", "error");
      return;
    }
    try {
      await updateApi.execute(() =>
        usersApi.updateProfile({
          address: { city, street, house, apartment: apartment || undefined },
        }),
      );
      await refreshUser();
      showNotification("Address updated", "success");
    } catch {
      return;
    }
  };

  const handleClearAddress = async () => {
    try {
      await updateApi.execute(() => usersApi.clearAddress());
      await refreshUser();
      showNotification("Address removed", "success");
    } catch {
      return;
    }
  };

  return (
    <form onSubmit={(e) => void handleUpdateAddress(e)} className={styles.form}>
      <Input
        label="City"
        name="city"
        autoComplete="address-level2"
        value={city}
        onChange={setCity}
        placeholder="City"
      />
      <Input
        label="Street"
        name="street"
        autoComplete="address-line1"
        value={street}
        onChange={setStreet}
        placeholder="Street"
      />
      <div className={styles.row}>
        <Input
          label="House"
          name="house"
          value={house}
          onChange={setHouse}
          placeholder="House"
        />
        <Input
          label="Apartment"
          name="apartment"
          value={apartment}
          onChange={setApartment}
          placeholder="Apt"
        />
      </div>
      <Button type="submit" loading={updateApi.loading}>
        Save Address
      </Button>
      {user?.address && (
        <Button
          type="button"
          variant="secondary"
          onClick={() => void handleClearAddress()}
          disabled={updateApi.loading}
        >
          Remove Address
        </Button>
      )}
    </form>
  );
}
