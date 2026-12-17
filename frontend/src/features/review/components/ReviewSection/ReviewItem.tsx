import { Pencil, Star, Trash2 } from "lucide-react";
import type { ReviewResponse } from "@/features/review/types/review";
import ReplyItem from "./ReplyItem";
import ReviewEditForm from "./ReviewEditForm";
import TextEditor from "./TextEditor";
import styles from "./ReviewSection.module.css";

interface Props {
  review: ReviewResponse;
  userId: number | undefined;
  isAdmin: boolean;
  editing: boolean;
  replying: boolean;
  editingReplyId: number | null;
  saving: boolean;
  sendingReply: boolean;
  savingReply: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onSave: (rating: number, comment: string) => void;
  onDelete: () => void;
  onStartReply: () => void;
  onCancelReply: () => void;
  onReply: (message: string) => void;
  onEditReply: (replyId: number) => void;
  onCancelReplyEdit: () => void;
  onSaveReply: (replyId: number, message: string) => void;
  onDeleteReply: (replyId: number) => void;
}

export default function ReviewItem({
  review,
  userId,
  isAdmin,
  editing,
  replying,
  editingReplyId,
  saving,
  sendingReply,
  savingReply,
  onEdit,
  onCancelEdit,
  onSave,
  onDelete,
  onStartReply,
  onCancelReply,
  onReply,
  onEditReply,
  onCancelReplyEdit,
  onSaveReply,
  onDeleteReply,
}: Props) {
  const own = review.userId === userId;

  return (
    <div className={styles.item}>
      <div className={styles.header}>
        <span className={styles.user}>{review.userName}</span>
        <div className={styles.rating}>
          {Array.from({ length: 5 }).map((_, i) => (
            <Star
              key={i}
              size={14}
              fill={i < review.rating ? "var(--color-rating)" : "none"}
              stroke="var(--color-rating)"
            />
          ))}
        </div>
        <span className={styles.date}>
          {new Date(review.createdAt).toLocaleDateString()}
          {review.updatedAt && review.updatedAt !== review.createdAt && (
            <span className={styles.edited}> (edited)</span>
          )}
        </span>
        {(own || isAdmin) && (
          <div className={styles.actions}>
            {own && (
              <button
                type="button"
                onClick={onEdit}
                className={styles.editBtn}
                aria-label="Edit review"
              >
                <Pencil size={14} />
              </button>
            )}
            <button
              type="button"
              onClick={onDelete}
              className={styles.deleteBtn}
              aria-label="Delete review"
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}
      </div>
      {editing ? (
        <ReviewEditForm
          review={review}
          loading={saving}
          onSave={onSave}
          onCancel={onCancelEdit}
        />
      ) : (
        review.comment && <p className={styles.comment}>{review.comment}</p>
      )}
      {review.replies && review.replies.length > 0 && (
        <div className={styles.replies}>
          {review.replies.map((reply) => (
            <ReplyItem
              key={reply.id}
              reply={reply}
              isAdmin={isAdmin}
              editing={editingReplyId === reply.id}
              saving={savingReply}
              onEdit={() => onEditReply(reply.id)}
              onCancel={onCancelReplyEdit}
              onSave={(message) => onSaveReply(reply.id, message)}
              onDelete={() => onDeleteReply(reply.id)}
            />
          ))}
        </div>
      )}
      {isAdmin && (
        <div className={styles.replyForm}>
          {replying ? (
            <TextEditor
              placeholder="Reply to this review..."
              submitLabel="Reply"
              loading={sendingReply}
              onSubmit={onReply}
              onCancel={onCancelReply}
            />
          ) : (
            <button
              type="button"
              onClick={onStartReply}
              className={styles.replyBtn}
            >
              Reply
            </button>
          )}
        </div>
      )}
    </div>
  );
}
