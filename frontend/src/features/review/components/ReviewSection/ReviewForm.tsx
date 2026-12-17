import { useState } from "react";
import Button from "@/components/UI/Button/Button";
import StarRatingInput from "./StarRatingInput";
import styles from "./ReviewSection.module.css";

interface Props {
  loading: boolean;
  onSubmit: (rating: number, comment: string) => Promise<boolean>;
}

export default function ReviewForm({ loading, onSubmit }: Props) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const submit = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (await onSubmit(rating, comment)) {
      setComment("");
      setRating(5);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} className={styles.form}>
      <StarRatingInput value={rating} size={20} onChange={setRating} />
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Share your thoughts... (optional)"
        rows={3}
        className={styles.textarea}
        maxLength={250}
      />
      <Button type="submit" loading={loading}>
        Submit Review
      </Button>
    </form>
  );
}
