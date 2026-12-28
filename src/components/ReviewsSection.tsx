import { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ExternalLink,
  LogIn,
  LogOut,
  Pencil,
  Star,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { STUDIO_INFO } from '../data/studio';
import { auth, googleProvider, isQuotaExceededError } from '../lib/firebase';
import type { GooglePlaceSummary } from '../lib/gmp';
import {
  createVisitorReview,
  deleteVisitorReview,
  fetchUserHelpfulMap,
  fetchVisitorReviews,
  REVIEW_LIMITS,
  REVIEW_SERVICE_TYPES,
  toggleHelpfulVote,
  updateVisitorReview,
  validateReviewInput,
  type ReviewServiceType,
  type VisitorReview,
} from '../lib/reviews';

type SourceFilter = 'all' | 'google' | 'web';
type SortOrder = 'newest' | 'highest';

interface UnifiedReview {
  id: string;
  source: 'google' | 'web';
  authorName: string;
  authorUid?: string;
  authorUri?: string;
  rating: number;
  serviceType?: ReviewServiceType;
  comment: string;
  dateLabel: string;
  sortTime: number;
  helpfulCount?: number;
}

interface ReviewsSectionProps {
  placeData: GooglePlaceSummary | null;
  placeLoading: boolean;
  placeError: string | null;
}

function formatDateId(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function StarRow({
  rating,
  size = 'sm',
}: {
  rating: number;
  size?: 'sm' | 'md';
}) {
  const cls = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
  return (
    <span
      className="inline-flex items-center gap-0.5 text-[#18181B]"
      aria-label={`Nilai ${rating} dari 5 bintang`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${cls} ${
            n <= Math.round(rating)
              ? 'fill-[#18181B] text-[#18181B]'
              : 'text-[#D4D4D8]'
          }`}
        />
      ))}
    </span>
  );
}

export function ReviewsSection({
  placeData,
  placeLoading,
  placeError,
}: ReviewsSectionProps) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [webReviews, setWebReviews] = useState<VisitorReview[]>([]);
  const [helpfulMap, setHelpfulMap] = useState<Record<string, boolean>>({});
  const [loadingWeb, setLoadingWeb] = useState(true);
  const [webError, setWebError] = useState<string | null>(null);

  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [starFilter, setStarFilter] = useState<number | null>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');

  // Composer state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [authorName, setAuthorName] = useState('');
  const [rating, setRating] = useState(5);
  const [serviceType, setServiceType] = useState<ReviewServiceType>('Potret');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((curr) => (curr === message ? null : curr)), 3500);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser?.displayName) {
        setAuthorName((prev) => prev || nextUser.displayName || '');
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    let active = true;
    setLoadingWeb(true);
    setWebError(null);
    fetchVisitorReviews()
      .then((items) => {
        if (!active) return;
        setWebReviews(items);
      })
      .catch((err) => {
        if (!active) return;
        if (isQuotaExceededError(err)) {
          setWebError(
            'Batas harian penyimpanan ulasan sedang penuh. Data akan tersedia kembali setelah reset harian.'
          );
        } else {
          setWebError('Ulasan pengunjung website belum dapat dimuat saat ini.');
        }
      })
      .finally(() => {
        if (active) setLoadingWeb(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const userUid = user?.uid ?? '';
  const reviewIdsKey = webReviews.map((r) => r.id).join(',');

  useEffect(() => {
    if (!authReady || !userUid || !reviewIdsKey) {
      setHelpfulMap({});
      return;
    }
    let active = true;
    fetchUserHelpfulMap(reviewIdsKey.split(','), userUid).then((map) => {
      if (active) setHelpfulMap(map);
    });
    return () => {
      active = false;
    };
  }, [authReady, userUid, reviewIdsKey]);

  const googleReviews: UnifiedReview[] = useMemo(() => {
    if (!placeData?.reviews?.length) return [];
    return placeData.reviews.map((rev, idx) => ({
      id: `google-${idx}-${rev.authorName}`,
      source: 'google',
      authorName: rev.authorName,
      authorUri: rev.authorUri,
      rating: rev.rating,
      comment: rev.text,
      dateLabel: rev.relativeTimeDescription || 'Google Maps',
      sortTime: rev.publishTime ? Date.parse(rev.publishTime) || 0 : 0,
    }));
  }, [placeData]);

  const visitorReviews: UnifiedReview[] = useMemo(
    () =>
      webReviews.map((rev) => ({
        id: rev.id,
        source: 'web',
        authorName: rev.authorName,
        authorUid: rev.authorUid,
        rating: rev.rating,
        serviceType: rev.serviceType,
        comment: rev.comment,
        dateLabel: formatDateId(rev.createdAt),
        sortTime: rev.createdAt.getTime(),
        helpfulCount: rev.helpfulCount,
      })),
    [webReviews]
  );

  const webAverage = useMemo(() => {
    if (webReviews.length === 0) return null;
    const total = webReviews.reduce((sum, r) => sum + r.rating, 0);
    return total / webReviews.length;
  }, [webReviews]);

  const visibleReviews = useMemo(() => {
    let list: UnifiedReview[] = [];
    if (sourceFilter === 'all') {
      list = [...visitorReviews, ...googleReviews];
    } else if (sourceFilter === 'google') {
      list = [...googleReviews];
    } else {
      list = [...visitorReviews];
    }
    if (starFilter !== null) {
      list = list.filter((r) => Math.round(r.rating) === starFilter);
    }
    if (sortOrder === 'highest') {
      list.sort((a, b) => b.rating - a.rating || b.sortTime - a.sortTime);
    } else {
      list.sort((a, b) => b.sortTime - a.sortTime);
    }
    return list;
  }, [sourceFilter, starFilter, sortOrder, visitorReviews, googleReviews]);

  const handleSignIn = async () => {
    setFormError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setFormError('Gagal masuk dengan Google. Silakan coba lagi.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setFormOpen(false);
    setEditingId(null);
  };

  const resetForm = () => {
    setEditingId(null);
    setRating(5);
    setServiceType('Potret');
    setComment('');
    setFormError(null);
    setAuthorName(user?.displayName || '');
  };

  const startEdit = (review: VisitorReview) => {
    setEditingId(review.id);
    setAuthorName(review.authorName);
    setRating(review.rating);
    setServiceType(review.serviceType);
    setComment(review.comment);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (!user) {
      setFormError('Masuk dengan akun Google terlebih dahulu untuk mengirim ulasan.');
      return;
    }

    const payload = { authorName, rating, serviceType, comment };
    const errMsg = validateReviewInput(payload);
    if (errMsg) {
      setFormError(errMsg);
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        await updateVisitorReview(editingId, payload);
        setWebReviews((prev) =>
          prev.map((item) =>
            item.id === editingId
              ? {
                  ...item,
                  authorName: payload.authorName.trim(),
                  rating: payload.rating,
                  serviceType: payload.serviceType,
                  comment: payload.comment.trim(),
                  updatedAt: new Date(),
                }
              : item
          )
        );
        showToast('Ulasan Anda berhasil diperbarui.');
      } else {
        const created = await createVisitorReview(payload);
        setWebReviews((prev) => [created, ...prev]);
        showToast('Terima kasih, ulasan Anda sudah tersimpan.');
      }
      resetForm();
      setFormOpen(false);
    } catch (error) {
      if (isQuotaExceededError(error)) {
        setFormError('Batas harian penyimpanan ulasan tercapai. Coba lagi besok.');
      } else {
        setFormError('Ulasan belum dapat disimpan. Periksa koneksi lalu coba kembali.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (reviewId: string) => {
    setDeletingId(reviewId);
    try {
      await deleteVisitorReview(reviewId);
      setWebReviews((prev) => prev.filter((item) => item.id !== reviewId));
      if (editingId === reviewId) {
        resetForm();
        setFormOpen(false);
      }
      showToast('Ulasan Anda telah dihapus.');
    } catch {
      showToast('Gagal menghapus ulasan. Silakan coba lagi.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleHelpful = async (reviewId: string) => {
    if (!user) {
      setFormError('Masuk dengan akun Google untuk menandai ulasan membantu.');
      setFormOpen(true);
      return;
    }
    const currentlyVoted = Boolean(helpfulMap[reviewId]);
    setVotingId(reviewId);
    try {
      const nextVoted = await toggleHelpfulVote(reviewId, currentlyVoted);
      setHelpfulMap((prev) => ({ ...prev, [reviewId]: nextVoted }));
      setWebReviews((prev) =>
        prev.map((item) =>
          item.id === reviewId
            ? {
                ...item,
                helpfulCount: Math.max(0, item.helpfulCount + (nextVoted ? 1 : -1)),
              }
            : item
        )
      );
    } catch {
      showToast('Gagal memperbarui dukungan ulasan.');
    } finally {
      setVotingId(null);
    }
  };

  const resetFilters = () => {
    setSourceFilter('all');
    setStarFilter(null);
    setSortOrder('newest');
  };

  return (
    <section
      id="ulasan"
      className="max-w-6xl mx-auto px-5 md:px-8 py-20 md:py-24 border-t border-[#E4E4E7]"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
        <div className="max-w-xl">
          <p className="text-sm text-[#52525B] mb-2">Pengalaman klien</p>
          <h2 className="font-display text-3xl md:text-4xl font-medium tracking-tight text-[#18181B]">
            Ulasan Google &amp; Pengunjung
          </h2>
          <p className="text-sm md:text-base text-[#52525B] mt-3 leading-relaxed">
            Kumpulan ulasan resmi dari Google Maps dan ulasan pengunjung website MR.G Studio Kasikan yang tersimpan secara permanen.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {user && (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-[#52525B] border border-[#E4E4E7] bg-white hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-ring"
            >
              <LogOut className="w-4 h-4" />
              Keluar
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (formOpen && !editingId) {
                setFormOpen(false);
              } else {
                resetForm();
                setFormOpen(true);
              }
            }}
            className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium bg-[#1E40AF] text-white hover:bg-[#1E3A8A] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-ring"
          >
            {formOpen && !editingId ? 'Tutup Form' : 'Tulis Ulasan'}
          </button>
        </div>
      </div>

      {/* Dual Summary Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 border border-[#E4E4E7] bg-white mb-10">
        <div className="p-6 md:p-7 border-b md:border-b-0 md:border-r border-[#E4E4E7] flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs text-[#52525B] mb-2">Google Maps (data langsung)</p>
            {placeLoading ? (
              <div className="h-9 w-40 bg-[#F4F4F5] animate-pulse" />
            ) : placeData?.rating !== null && placeData?.rating !== undefined ? (
              <div className="flex items-baseline gap-3">
                <span className="font-mono tabular-nums text-3xl font-medium text-[#18181B]">
                  {placeData.rating.toFixed(1).replace('.', ',')}
                </span>
                <StarRow rating={placeData.rating} size="md" />
                <span className="text-sm text-[#52525B]">
                  <span className="font-mono tabular-nums">
                    {placeData.userRatingCount ?? googleReviews.length}
                  </span>{' '}
                  ulasan Google
                </span>
              </div>
            ) : (
              <p className="text-sm text-[#52525B]">
                {placeError || 'Rating Google belum tersedia di tampilan ini.'}
              </p>
            )}
          </div>
          <a
            href={placeData?.googleMapsURI || STUDIO_INFO.googleMapsShortUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E40AF] hover:underline underline-offset-4 w-fit"
          >
            Lihat &amp; beri ulasan di Google Maps
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="p-6 md:p-7 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs text-[#52525B] mb-2">Pengunjung Website (tersimpan)</p>
            {loadingWeb ? (
              <div className="h-9 w-40 bg-[#F4F4F5] animate-pulse" />
            ) : webAverage !== null ? (
              <div className="flex items-baseline gap-3">
                <span className="font-mono tabular-nums text-3xl font-medium text-[#18181B]">
                  {webAverage.toFixed(1).replace('.', ',')}
                </span>
                <StarRow rating={webAverage} size="md" />
                <span className="text-sm text-[#52525B]">
                  <span className="font-mono tabular-nums">{webReviews.length}</span>{' '}
                  ulasan tersimpan
                </span>
              </div>
            ) : (
              <p className="text-sm text-[#52525B]">
                Belum ada ulasan pengunjung website. Jadilah yang pertama membagikan pengalaman.
              </p>
            )}
          </div>
          <p className="text-xs text-[#71717A]">
            Ulasan tersimpan di database dan dapat diedit atau dihapus oleh penulisnya.
          </p>
        </div>
      </div>

      {/* Toast confirmation */}
      {toast && (
        <div
          role="status"
          className="mb-6 px-4 py-3 bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] text-sm font-medium"
        >
          {toast}
        </div>
      )}

      {/* Review Composer */}
      {formOpen && (
        <div className="mb-10 bg-white border border-[#E4E4E7] p-6 md:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h3 className="font-display text-2xl font-medium text-[#18181B]">
                {editingId ? 'Edit Ulasan Anda' : 'Bagikan Pengalaman Anda'}
              </h3>
              <p className="text-sm text-[#52525B] mt-1">
                Ceritakan kualitas hasil foto, layanan tim, atau kemudahan akses ke studio.
              </p>
            </div>
            {user && (
              <span className="text-xs text-[#52525B]">
                Masuk sebagai <strong className="text-[#18181B]">{user.displayName || 'Pengguna Google'}</strong>
              </span>
            )}
          </div>

          {!authReady ? (
            <div className="h-12 bg-[#F4F4F5] animate-pulse" />
          ) : !user ? (
            <div className="border-t border-[#E4E4E7] pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-sm text-[#52525B]">
                Untuk mencegah spam dan memastikan Anda bisa mengedit ulasan sendiri, masuk terlebih dahulu dengan akun Google.
              </p>
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#18181B] text-white hover:bg-[#27272A] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-ring"
              >
                <LogIn className="w-4 h-4" />
                Masuk dengan Google
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5 border-t border-[#E4E4E7] pt-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div>
                  <label
                    htmlFor="review-author"
                    className="block text-xs font-medium text-[#18181B] mb-2"
                  >
                    Nama tampilan
                  </label>
                  <input
                    id="review-author"
                    type="text"
                    required
                    minLength={REVIEW_LIMITS.authorNameMin}
                    maxLength={REVIEW_LIMITS.authorNameMax}
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="Contoh: Rina Sari"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8F8F7] border border-[#E4E4E7] text-[#18181B] focus:bg-white focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="review-service"
                    className="block text-xs font-medium text-[#18181B] mb-2"
                  >
                    Jenis layanan
                  </label>
                  <select
                    id="review-service"
                    value={serviceType}
                    onChange={(e) => setServiceType(e.target.value as ReviewServiceType)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8F8F7] border border-[#E4E4E7] text-[#18181B] focus:bg-white focus:border-[#1E40AF] focus:outline-none"
                  >
                    {REVIEW_SERVICE_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#18181B] mb-2">
                    Nilai bintang
                  </span>
                  <div className="flex items-center gap-1 h-[42px]">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setRating(value)}
                        aria-label={`Beri ${value} bintang`}
                        className="p-1.5 cursor-pointer focus-ring"
                      >
                        <Star
                          className={`w-6 h-6 transition-colors ${
                            value <= rating
                              ? 'fill-[#18181B] text-[#18181B]'
                              : 'text-[#D4D4D8] hover:text-[#71717A]'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="ml-2 font-mono tabular-nums text-sm text-[#52525B]">
                      {rating}/5
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="review-comment"
                    className="block text-xs font-medium text-[#18181B]"
                  >
                    Isi ulasan
                  </label>
                  <span className="font-mono tabular-nums text-xs text-[#71717A]">
                    {comment.length}/{REVIEW_LIMITS.commentMax}
                  </span>
                </div>
                <textarea
                  id="review-comment"
                  rows={4}
                  required
                  minLength={REVIEW_LIMITS.commentMin}
                  maxLength={REVIEW_LIMITS.commentMax}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Tulis pengalaman Anda minimal 10 karakter..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F8F7] border border-[#E4E4E7] text-[#18181B] focus:bg-white focus:border-[#1E40AF] focus:outline-none resize-y"
                />
              </div>

              {formError && (
                <p role="alert" className="text-sm text-red-700 font-medium">
                  {formError}
                </p>
              )}

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-sm font-medium bg-[#1E40AF] text-white hover:bg-[#1E3A8A] disabled:opacity-60 transition-colors cursor-pointer focus-ring"
                >
                  {submitting
                    ? 'Menyimpan...'
                    : editingId
                      ? 'Simpan Perubahan'
                      : 'Kirim Ulasan'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setFormOpen(false);
                  }}
                  className="px-4 py-2.5 text-sm font-medium text-[#52525B] border border-[#E4E4E7] bg-white hover:text-[#18181B] transition-colors cursor-pointer focus-ring"
                >
                  Batal
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Filter & Sort Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[#E4E4E7]">
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Filter sumber ulasan"
            className="inline-flex items-center gap-1 p-1 bg-[#EFEFED] border border-[#E4E4E7]"
          >
            {(
              [
                ['all', `Semua (${visitorReviews.length + googleReviews.length})`],
                ['google', `Google (${googleReviews.length})`],
                ['web', `Website (${visitorReviews.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSourceFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-ring ${
                  sourceFilter === key
                    ? 'bg-white text-[#18181B] shadow-xs'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Filter nilai bintang"
            className="inline-flex items-center gap-1 p-1 bg-[#EFEFED] border border-[#E4E4E7]"
          >
            <button
              type="button"
              onClick={() => setStarFilter(null)}
              className={`px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer focus-ring ${
                starFilter === null
                  ? 'bg-white text-[#18181B] shadow-xs'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              Semua ★
            </button>
            {[5, 4, 3].map((stars) => (
              <button
                key={stars}
                type="button"
                onClick={() => setStarFilter(stars)}
                className={`px-2.5 py-1.5 text-xs font-mono tabular-nums font-medium whitespace-nowrap shrink-0 cursor-pointer focus-ring ${
                  starFilter === stars
                    ? 'bg-white text-[#18181B] shadow-xs'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                {stars}★
              </button>
            ))}
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[#52525B] shrink-0">
          <span>Urutkan:</span>
          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as SortOrder)}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E4E4E7] text-[#18181B] focus:border-[#1E40AF] focus:outline-none"
          >
            <option value="newest">Terbaru</option>
            <option value="highest">Rating Tertinggi</option>
          </select>
        </label>
      </div>

      {/* Review List */}
      {webError && sourceFilter !== 'google' && (
        <p className="mt-6 text-sm text-amber-800 bg-amber-50 border border-amber-200 px-4 py-3">
          {webError}
        </p>
      )}

      {loadingWeb && placeLoading ? (
        <div className="divide-y divide-[#E4E4E7]">
          {[1, 2, 3].map((n) => (
            <div key={n} className="py-7 space-y-3">
              <div className="h-4 w-48 bg-[#EFEFED] animate-pulse" />
              <div className="h-4 w-full bg-[#EFEFED] animate-pulse" />
            </div>
          ))}
        </div>
      ) : visibleReviews.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-base font-medium text-[#18181B]">
            Belum ada ulasan yang cocok dengan filter ini.
          </p>
          <p className="text-sm text-[#52525B] mt-2">
            Coba tampilkan semua sumber ulasan atau bagikan ulasan pertama Anda.
          </p>
          {(sourceFilter !== 'all' || starFilter !== null) && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 px-4 py-2 text-sm font-medium border border-[#E4E4E7] bg-white text-[#18181B] hover:border-[#18181B] transition-colors cursor-pointer"
            >
              Reset Filter
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-[#E4E4E7]">
          {visibleReviews.map((review) => {
            const isOwner = review.source === 'web' && user?.uid === review.authorUid;
            const voted = review.source === 'web' && Boolean(helpfulMap[review.id]);
            const rawVisitor =
              review.source === 'web'
                ? webReviews.find((r) => r.id === review.id)
                : undefined;

            return (
              <article key={review.id} className="py-7 flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    {review.authorUri ? (
                      <a
                        href={review.authorUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-semibold text-[#18181B] hover:underline underline-offset-4"
                      >
                        {review.authorName}
                      </a>
                    ) : (
                      <span className="text-sm font-semibold text-[#18181B]">
                        {review.authorName}
                      </span>
                    )}
                    <span className="text-xs text-[#71717A]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-[#52525B]">
                      {review.source === 'google' ? 'Google Maps' : 'Pengunjung Web'}
                    </span>
                    {review.serviceType && (
                      <>
                        <span className="text-xs text-[#71717A]" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs text-[#52525B]">{review.serviceType}</span>
                      </>
                    )}
                    <span className="text-xs text-[#71717A]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-mono tabular-nums text-[#71717A]">
                      {review.dateLabel}
                    </span>
                  </div>

                  <StarRow rating={review.rating} />
                </div>

                {review.comment && (
                  <p className="text-sm md:text-[15px] text-[#27272A] leading-relaxed max-w-3xl">
                    {review.comment}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  {review.source === 'web' && (
                    <button
                      type="button"
                      disabled={votingId === review.id}
                      onClick={() => handleHelpful(review.id)}
                      className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer focus-ring ${
                        voted
                          ? 'text-[#1E40AF]'
                          : 'text-[#52525B] hover:text-[#18181B]'
                      }`}
                    >
                      <ThumbsUp
                        className={`w-3.5 h-3.5 ${voted ? 'fill-[#1E40AF]' : ''}`}
                      />
                      Membantu
                      <span className="font-mono tabular-nums">
                        ({review.helpfulCount ?? 0})
                      </span>
                    </button>
                  )}

                  {isOwner && rawVisitor && (
                    <>
                      <button
                        type="button"
                        onClick={() => startEdit(rawVisitor)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#52525B] hover:text-[#18181B] cursor-pointer focus-ring"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === review.id}
                        onClick={() => handleDelete(review.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-900 cursor-pointer focus-ring"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {deletingId === review.id ? 'Menghapus...' : 'Hapus'}
                      </button>
                    </>
                  )}

                  {review.source === 'google' && (
                    <span className="text-xs text-[#71717A]">
                      Ulasan bersumber dari Google
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
