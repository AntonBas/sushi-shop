import { Star } from "lucide-react";
import styles from "./ReviewSection.module.css";

interface Props {
  value: number;
  size: number;
  onChange: (value: number) => void;
}

export default function StarRatingInput({ value, size, onChange }: Props) {
  return (
    <div className={styles.stars}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          className={styles.starBtn}
          aria-label={`Rate ${star} star${star > 1 ? "s" : ""}`}
        >
          <Star
            size={size}
            fill={star <= value ? "var(--color-rating)" : "none"}
            stroke="var(--color-rating)"
          />
        </button>
      ))}
    </div>
  );
}
