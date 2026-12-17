import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/context/useAuth";
import AddressForm from "./AddressForm";
import ProfileForm from "./ProfileForm";
import SecuritySection from "./SecuritySection";
import styles from "./ProfilePage.module.css";

type Tab = "profile" | "address" | "security";

function tabFromPath(pathname: string): Tab {
  if (pathname.endsWith("/address")) return "address";
  if (pathname.endsWith("/security")) return "security";
  return "profile";
}

export default function ProfilePage() {
  const { user } = useAuth();
  const location = useLocation();
  const activeTab = tabFromPath(location.pathname);

  return (
    <div>
      <h1 className={styles.title}>My Profile</h1>
      <div className={styles.tabs}>
        <Link
          to="/profile"
          className={`${styles.tab} ${activeTab === "profile" ? styles.active : ""}`}
        >
          Profile
        </Link>
        <Link
          to="/profile/address"
          className={`${styles.tab} ${activeTab === "address" ? styles.active : ""}`}
        >
          Address
        </Link>
        <Link
          to="/profile/security"
          className={`${styles.tab} ${activeTab === "security" ? styles.active : ""}`}
        >
          Security
        </Link>
      </div>
      {activeTab === "profile" && <ProfileForm key={user?.email} />}
      {activeTab === "address" && <AddressForm key={user?.email} />}
      {activeTab === "security" && <SecuritySection />}
    </div>
  );
}
