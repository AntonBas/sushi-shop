import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/common/useApi";
import * as reviewsApi from "@/features/review/api/reviews";
import { useNotification } from "@/context/useNotification";
import { getErrorMessage } from "@/api/errorMessage";
import Pagination from "@/components/UI/Pagination/Pagination";
import type {
  ReviewResponse,
  ReviewReplyResponse,
  ReviewStatusResponse,
} from "@/features/review/types/review";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import ReviewForm from "./ReviewForm";
import ReviewItem from "./ReviewItem";
import styles from "./ReviewSection.module.css";

interface Props {
  productId: number;
}

export default function ReviewSection({ productId }: Props) {
  const { user, isAdmin } = useAuth();
  const { showNotification } = useNotification();
  const createApi = useApi<ReviewResponse>();
  const updateApi = useApi<ReviewResponse>();
  const replyApi = useApi<ReviewReplyResponse>();
  const updateReplyApi = useApi<ReviewReplyResponse>();
  const [reviews, setReviews] = useState<ReviewResponse[]>([]);
  const [reviewPage, setReviewPage] = useState(0);
  const [totalReviewPages, setTotalReviewPages] = useState(0);
  const [totalReviews, setTotalReviews] = useState(0);
  const [reviewSort, setReviewSort] = useState("createdAt,desc");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [replyingId, setReplyingId] = useState<number | null>(null);
  const [editingReplyId, setEditingReplyId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleteReplyId, setDeleteReplyId] = useState<number | null>(null);
  const [reviewStatus, setReviewStatus] = useState<ReviewStatusResponse | null>(
    null,
  );

  const loadReviews = useCallback(
    (page: number) => {
      const fetchPage = (target: number) => {
        reviewsApi
          .getReviews(productId, target, 5, reviewSort)
          .then((res) => {
            const lastPage = res.page.totalPages - 1;
            if (res.content.length === 0 && target > 0 && lastPage >= 0) {
              fetchPage(Math.min(target - 1, lastPage));
              return;
            }
            setReviewPage(target);
            setReviews(res.content);
            setTotalReviewPages(res.page.totalPages);
            setTotalReviews(res.page.totalElements);
          })
          .catch((err: unknown) => {
            showNotification(
              getErrorMessage(err, "Failed to load reviews"),
              "error",
            );
          });
      };
      fetchPage(page);
    },
    [productId, reviewSort, showNotification],
  );

  useEffect(() => {
    loadReviews(0);
  }, [loadReviews]);

  const loadReviewStatus = useCallback(() => {
    if (!user) return;
    reviewsApi
      .getMyReviewStatus(productId)
      .then(setReviewStatus)
      .catch(() => setReviewStatus(null));
  }, [productId, user]);

  useEffect(() => {
    loadReviewStatus();
  }, [loadReviewStatus]);

  const handleReviewSortChange = (value: string) => {
    setReviewSort(value);
    setReviewPage(0);
  };

  const showError = (err: unknown, fallback: string) => {
    showNotification(getErrorMessage(err, fallback), "error");
  };

  const handleSubmit = async (rating: number, comment: string) => {
    try {
      await createApi.execute(() =>
        reviewsApi.createReview({
          productId,
          rating,
          comment: comment || undefined,
        }),
      );
    } catch {
      return false;
    }
    setReviewStatus((prev) => (prev ? { ...prev, reviewed: true } : prev));
    loadReviews(reviewPage);
    return true;
  };

  const handleUpdate = async (
    reviewId: number,
    rating: number,
    comment: string,
  ) => {
    try {
      await updateApi.execute(() =>
        reviewsApi.updateReview(reviewId, {
          productId,
          rating,
          comment: comment || undefined,
        }),
      );
    } catch {
      return;
    }
    setEditingId(null);
    loadReviews(reviewPage);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await reviewsApi.deleteReview(deleteId);
      setDeleteId(null);
      loadReviews(reviewPage);
      loadReviewStatus();
    } catch (err: unknown) {
      showError(err, "Failed to delete review");
    }
  };

  const handleReply = async (reviewId: number, message: string) => {
    if (!message.trim()) return;
    try {
      await replyApi.execute(() => reviewsApi.addReply(reviewId, { message }));
    } catch {
      return;
    }
    setReplyingId(null);
    loadReviews(reviewPage);
  };

  const handleUpdateReply = async (replyId: number, message: string) => {
    if (!message.trim()) return;
    try {
      await updateReplyApi.execute(() =>
        reviewsApi.updateReply(replyId, { message }),
      );
    } catch {
      return;
    }
    setEditingReplyId(null);
    loadReviews(reviewPage);
  };

  const handleDeleteReply = async () => {
    if (!deleteReplyId) return;
    try {
      await reviewsApi.deleteReply(deleteReplyId);
      setDeleteReplyId(null);
      loadReviews(reviewPage);
    } catch (err: unknown) {
      showError(err, "Failed to delete reply");
    }
  };

  return (
    <div className={styles.section}>
      <div className={styles.titleRow}>
        <h2 className={styles.title}>Reviews ({totalReviews})</h2>
        {reviews.length > 0 && (
          <select
            value={reviewSort}
            onChange={(e) => handleReviewSortChange(e.target.value)}
            className={styles.sortSelect}
            aria-label="Sort reviews"
          >
            <option value="createdAt,desc">Newest</option>
            <option value="createdAt,asc">Oldest</option>
            <option value="rating,desc">Highest Rating</option>
            <option value="rating,asc">Lowest Rating</option>
          </select>
        )}
      </div>
      {user && reviewStatus?.reviewed && (
        <p className={styles.empty}>You have already reviewed this product.</p>
      )}
      {user &&
        reviewStatus &&
        !reviewStatus.reviewed &&
        !reviewStatus.purchased && (
          <p className={styles.empty}>
            Only customers who received this product can leave a review.
          </p>
        )}
      {user &&
        reviewStatus &&
        !reviewStatus.reviewed &&
        reviewStatus.purchased && (
          <ReviewForm loading={createApi.loading} onSubmit={handleSubmit} />
        )}
      {reviews.length > 0 ? (
        <div className={styles.list}>
          {reviews.map((review) => (
            <ReviewItem
              key={review.id}
              review={review}
              userId={user?.id}
              isAdmin={isAdmin}
              editing={editingId === review.id}
              replying={replyingId === review.id}
              editingReplyId={editingReplyId}
              saving={updateApi.loading}
              sendingReply={replyApi.loading}
              savingReply={updateReplyApi.loading}
              onEdit={() => setEditingId(review.id)}
              onCancelEdit={() => setEditingId(null)}
              onSave={(rating, comment) =>
                void handleUpdate(review.id, rating, comment)
              }
              onDelete={() => setDeleteId(review.id)}
              onStartReply={() => setReplyingId(review.id)}
              onCancelReply={() => setReplyingId(null)}
              onReply={(message) => void handleReply(review.id, message)}
              onEditReply={setEditingReplyId}
              onCancelReplyEdit={() => setEditingReplyId(null)}
              onSaveReply={(replyId, message) =>
                void handleUpdateReply(replyId, message)
              }
              onDeleteReply={setDeleteReplyId}
            />
          ))}
          {totalReviewPages > 1 && (
            <Pagination
              currentPage={reviewPage}
              totalPages={totalReviewPages}
              onPageChange={(p) => {
                setReviewPage(p);
                loadReviews(p);
              }}
            />
          )}
        </div>
      ) : (
        <p className={styles.empty}>No reviews yet. Be the first!</p>
      )}
      <ConfirmDeleteModal
        isOpen={!!deleteId}
        title="Delete Review"
        message="Are you sure you want to delete your review?"
        onClose={() => setDeleteId(null)}
        onConfirm={() => void handleDelete()}
      />
      <ConfirmDeleteModal
        isOpen={!!deleteReplyId}
        title="Delete Reply"
        message="Are you sure you want to delete this reply?"
        onClose={() => setDeleteReplyId(null)}
        onConfirm={() => void handleDeleteReply()}
      />
    </div>
  );
}
