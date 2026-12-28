import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

export type ReviewServiceType =
  | 'Potret'
  | 'Pernikahan'
  | 'Wisuda'
  | 'Produk'
  | 'Videografi';

export const REVIEW_SERVICE_TYPES: ReviewServiceType[] = [
  'Potret',
  'Pernikahan',
  'Wisuda',
  'Produk',
  'Videografi',
];

export const REVIEW_LIMITS = {
  authorNameMin: 2,
  authorNameMax: 60,
  commentMin: 10,
  commentMax: 800,
  listLimit: 50,
} as const;

export interface VisitorReview {
  id: string;
  authorUid: string;
  authorName: string;
  rating: number;
  serviceType: ReviewServiceType;
  comment: string;
  helpfulCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReviewInput {
  authorName: string;
  rating: number;
  serviceType: ReviewServiceType;
  comment: string;
}

const REVIEWS_COLLECTION = 'reviews';

export function validateReviewInput(input: ReviewInput): string | null {
  const cleanName = input.authorName.trim();
  const cleanComment = input.comment.trim();
  if (cleanName.length < REVIEW_LIMITS.authorNameMin) {
    return `Nama minimal ${REVIEW_LIMITS.authorNameMin} karakter.`;
  }
  if (cleanName.length > REVIEW_LIMITS.authorNameMax) {
    return `Nama maksimal ${REVIEW_LIMITS.authorNameMax} karakter.`;
  }
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    return 'Pilih nilai bintang antara 1 sampai 5.';
  }
  if (!REVIEW_SERVICE_TYPES.includes(input.serviceType)) {
    return 'Pilih kategori layanan yang tersedia.';
  }
  if (cleanComment.length < REVIEW_LIMITS.commentMin) {
    return `Ulasan minimal ${REVIEW_LIMITS.commentMin} karakter.`;
  }
  if (cleanComment.length > REVIEW_LIMITS.commentMax) {
    return `Ulasan maksimal ${REVIEW_LIMITS.commentMax} karakter.`;
  }
  return null;
}

function toDate(value: unknown): Date {
  if (value instanceof Timestamp) {
    return value.toDate();
  }
  return new Date();
}

export async function fetchVisitorReviews(): Promise<VisitorReview[]> {
  try {
    const q = query(
      collection(db, REVIEWS_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(REVIEW_LIMITS.listLimit)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        authorUid: String(data.authorUid ?? ''),
        authorName: String(data.authorName ?? 'Pengunjung'),
        rating: Number(data.rating ?? 5),
        serviceType: REVIEW_SERVICE_TYPES.includes(data.serviceType as ReviewServiceType)
          ? (data.serviceType as ReviewServiceType)
          : 'Potret',
        comment: String(data.comment ?? ''),
        helpfulCount: Number(data.helpfulCount ?? 0),
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, REVIEWS_COLLECTION);
  }
}

export async function fetchUserHelpfulMap(
  reviewIds: string[],
  userUid: string
): Promise<Record<string, boolean>> {
  const result: Record<string, boolean> = {};
  if (!userUid || reviewIds.length === 0) return result;
  await Promise.all(
    reviewIds.slice(0, 30).map(async (reviewId) => {
      try {
        const snap = await getDoc(doc(db, REVIEWS_COLLECTION, reviewId, 'helpfulVotes', userUid));
        result[reviewId] = snap.exists();
      } catch {
        result[reviewId] = false;
      }
    })
  );
  return result;
}

export async function createVisitorReview(input: ReviewInput): Promise<VisitorReview> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk dengan akun Google terlebih dahulu untuk mengirim ulasan.');
  }
  const validationError = validateReviewInput(input);
  if (validationError) {
    throw new Error(validationError);
  }

  const authorName = input.authorName.trim().slice(0, REVIEW_LIMITS.authorNameMax);
  const comment = input.comment.trim().slice(0, REVIEW_LIMITS.commentMax);
  const newRef = doc(collection(db, REVIEWS_COLLECTION));

  try {
    const batch = writeBatch(db);
    batch.set(newRef, {
      authorUid: user.uid,
      authorName,
      rating: input.rating,
      serviceType: input.serviceType,
      comment,
      helpfulCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const now = new Date();
    return {
      id: newRef.id,
      authorUid: user.uid,
      authorName,
      rating: input.rating,
      serviceType: input.serviceType,
      comment,
      helpfulCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${REVIEWS_COLLECTION}/${newRef.id}`);
  }
}

export async function updateVisitorReview(
  reviewId: string,
  input: ReviewInput
): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk terlebih dahulu untuk mengedit ulasan.');
  }
  const validationError = validateReviewInput(input);
  if (validationError) {
    throw new Error(validationError);
  }

  const path = `${REVIEWS_COLLECTION}/${reviewId}`;
  try {
    await updateDoc(doc(db, REVIEWS_COLLECTION, reviewId), {
      authorName: input.authorName.trim().slice(0, REVIEW_LIMITS.authorNameMax),
      rating: input.rating,
      serviceType: input.serviceType,
      comment: input.comment.trim().slice(0, REVIEW_LIMITS.commentMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVisitorReview(reviewId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk terlebih dahulu untuk menghapus ulasan.');
  }
  const path = `${REVIEWS_COLLECTION}/${reviewId}`;
  try {
    await deleteDoc(doc(db, REVIEWS_COLLECTION, reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function toggleHelpfulVote(
  reviewId: string,
  currentlyVoted: boolean
): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Masuk dengan akun Google untuk menandai ulasan membantu.');
  }

  const reviewRef = doc(db, REVIEWS_COLLECTION, reviewId);
  const voteRef = doc(db, REVIEWS_COLLECTION, reviewId, 'helpfulVotes', user.uid);

  try {
    const batch = writeBatch(db);
    if (currentlyVoted) {
      batch.delete(voteRef);
      batch.update(reviewRef, { helpfulCount: increment(-1) });
      await batch.commit();
      return false;
    }
    batch.set(voteRef, {
      voterUid: user.uid,
      createdAt: serverTimestamp(),
    });
    batch.update(reviewRef, { helpfulCount: increment(1) });
    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${REVIEWS_COLLECTION}/${reviewId}/helpfulVotes/${user.uid}`
    );
  }
}
