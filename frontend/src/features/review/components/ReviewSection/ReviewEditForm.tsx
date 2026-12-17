import { useState } from "react";
import type { ReviewResponse } from "@/features/review/types/review";
import StarRatingInput from "./StarRatingInput";
import TextEditor from "./TextEditor";
import styles from "./ReviewSection.module.css";

interface Props {
  review: ReviewResponse;
  loading: boolean;
  onSave: (rating: number, comment: string) => void;
  onCancel: () => void;
}

export default function ReviewEditForm({
  review,
  loading,
  onSave,
  onCancel,
}: Props) {
  const [rating, setRating] = useState(review.rating);

  return (
    <div className={styles.editForm}>
      <StarRatingInput value={rating} size={16} onChange={setRating} />
      <TextEditor
        initialValue={review.comment || ""}
        submitLabel="Save"
        loading={loading}
        onSubmit={(comment) => onSave(rating, comment)}
        onCancel={onCancel}
      />
    </div>
  );
}
