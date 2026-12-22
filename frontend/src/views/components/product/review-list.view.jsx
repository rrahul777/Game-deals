/**
 * @file src/views/components/product/review-list.view.jsx
 * @description Customer rating breakdown summary with count-up average, scaleX bar fill on scroll, and verified review cards.
 * @layer View
 * @usedBy ProductDetailPage.
 */

import { CheckCircle2, Star } from 'lucide-react';
import { useCountUp } from '../../../controllers/use-count-up.controller.js';
import { useInView } from '../../../controllers/use-in-view.controller.js';
import { Icon } from '../common/icon.view.jsx';

/**
 * Renders customer review summary bars and individual review cards.
 * @param {object} props - Component props.
 * @param {Array<import('../../../models/review.model.js').ProductReview>} props.reviews - Product reviews.
 * @param {{ average: number, total: number, breakdown: Record<number, number> }} props.summary - Rating summary stats.
 * @returns {JSX.Element} Customer reviews section.
 */
export function ReviewList({ reviews, summary }) {
  const { ref, inView } = useInView(0.05);
  const animatedAverage = useCountUp({
    target: summary.average,
    active: inView,
    duration: 700,
    decimals: 1,
  });

  return (
    <div ref={ref} className="grid gap-8 lg:grid-cols-12">
      {/* Rating Summary Card */}
      <div className="dt-card space-y-4 p-6 lg:col-span-4">
        <div className="flex items-baseline gap-3">
          <span className="font-mono text-4xl font-bold text-text">
            {animatedAverage.toFixed(1)}
          </span>
          <div className="space-y-0.5">
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <Icon
                  key={star}
                  icon={Star}
                  size="dense"
                  className={
                    star <= Math.round(summary.average)
                      ? 'fill-warning text-warning'
                      : 'text-border'
                  }
                />
              ))}
            </div>
            <p className="text-xs text-text-muted">Based on {summary.total} reviews</p>
          </div>
        </div>

        <div className="space-y-2 pt-2">
          {[5, 4, 3, 2, 1].map((star, idx) => {
            const count = summary.breakdown[star] || 0;
            const ratio = summary.total > 0 ? count / summary.total : 0;
            return (
              <div key={star} className="flex items-center gap-2 text-xs">
                <span className="inline-flex w-7 items-center gap-0.5 font-mono text-text-muted">
                  {star}
                  <Icon icon={Star} size="dense" className="fill-warning text-warning" />
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-pill bg-surface-2">
                  <div
                    className="h-full w-full origin-left rounded-pill bg-primary transition-transform duration-700 ease-[var(--ease-out)]"
                    style={{
                      transform: `scaleX(${inView ? ratio.toFixed(3) : 0})`,
                      transitionDelay: `${idx * 60}ms`,
                    }}
                  />
                </div>
                <span className="w-6 text-right font-mono text-text-muted">{count}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Review List */}
      <div className="space-y-4 lg:col-span-8">
        {reviews.length === 0 ? (
          <div className="dt-card p-6 text-sm text-text-muted">
            No customer reviews posted yet for this item.
          </div>
        ) : (
          reviews.map((review) => (
            <article key={review.id} className="dt-card space-y-2.5 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Icon
                        key={star}
                        icon={Star}
                        size="dense"
                        className={
                          star <= review.rating ? 'fill-warning text-warning' : 'text-border'
                        }
                      />
                    ))}
                  </div>
                  <h4 className="font-heading text-sm font-semibold text-text">{review.title}</h4>
                </div>
                <span className="font-mono text-xs text-text-muted">{review.createdAt}</span>
              </div>

              <p className="text-sm leading-relaxed text-text-muted">{review.comment}</p>

              <div className="flex items-center gap-2 pt-1 text-xs text-text-muted">
                <span className="font-medium text-text">{review.author}</span>
                <span>· {review.city}</span>
                {review.verifiedPurchase && (
                  <span className="inline-flex items-center gap-1 text-success-text">
                    <Icon icon={CheckCircle2} size="dense" />
                    Verified buyer
                  </span>
                )}
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
