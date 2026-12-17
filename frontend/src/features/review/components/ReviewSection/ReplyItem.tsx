import { Pencil, Trash2 } from "lucide-react";
import type { ReviewReplyResponse } from "@/features/review/types/review";
import TextEditor from "./TextEditor";
import styles from "./ReviewSection.module.css";

interface Props {
  reply: ReviewReplyResponse;
  isAdmin: boolean;
  editing: boolean;
  saving: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: (message: string) => void;
  onDelete: () => void;
}

export default function ReplyItem({
  reply,
  isAdmin,
  editing,
  saving,
  onEdit,
  onCancel,
  onSave,
  onDelete,
}: Props) {
  return (
    <div className={styles.reply}>
      <div className={styles.replyHeader}>
        <span className={styles.replyAuthor}>{reply.authorName}</span>
        <span className={styles.replyDate}>
          {new Date(reply.createdAt).toLocaleDateString()}
        </span>
        {isAdmin && (
          <div className={styles.actions}>
            <button
              type="button"
              onClick={onEdit}
              className={styles.editBtn}
              aria-label="Edit reply"
            >
              <Pencil size={12} />
            </button>
            <button
              type="button"
              onClick={onDelete}
              className={styles.deleteBtn}
              aria-label="Delete reply"
            >
              <Trash2 size={12} />
            </button>
          </div>
        )}
      </div>
      {editing ? (
        <div className={styles.editForm}>
          <TextEditor
            initialValue={reply.message}
            submitLabel="Save"
            loading={saving}
            onSubmit={onSave}
            onCancel={onCancel}
          />
        </div>
      ) : (
        <p className={styles.replyMessage}>{reply.message}</p>
      )}
    </div>
  );
}
