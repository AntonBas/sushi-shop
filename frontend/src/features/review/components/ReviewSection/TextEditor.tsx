import { useState } from "react";
import Button from "@/components/UI/Button/Button";
import styles from "./ReviewSection.module.css";

interface Props {
  initialValue?: string;
  placeholder?: string;
  submitLabel: string;
  loading: boolean;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}

export default function TextEditor({
  initialValue = "",
  placeholder,
  submitLabel,
  loading,
  onSubmit,
  onCancel,
}: Props) {
  const [value, setValue] = useState(initialValue);

  return (
    <>
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        rows={2}
        className={styles.textarea}
        maxLength={250}
      />
      <div className={styles.editActions}>
        <Button onClick={onCancel} variant="secondary">
          Cancel
        </Button>
        <Button onClick={() => onSubmit(value)} loading={loading}>
          {submitLabel}
        </Button>
      </div>
    </>
  );
}
