/**
 * @file src/views/components/common/worm-pagination.view.jsx
 * @description Scroll-synced dot pagination bar where the active indicator stretches into a gliding worm pill.
 * @layer View
 * @usedBy ProductCarouselView, NewArrivalsSection, OffersSection, and TopGearSection.
 */

/**
 * Renders interactive pagination dots with a GPU-animated worm pill indicator.
 * @param {object} props - Pagination props.
 * @param {number} props.totalDots - Total pagination pages.
 * @param {number} props.activeIndex - Currently active dot index.
 * @param {import('react').MutableRefObject<HTMLElement|null>} props.wormPillRef - Ref for the gliding worm pill.
 * @param {(index: number) => void} props.onSelectDot - Click callback scrolling to dot page.
 * @param {string} [props.label='Carousel pagination'] - Accessible nav label.
 * @param {'primary'|'accent'} [props.tone='primary'] - Active worm accent tone.
 * @returns {JSX.Element|null} Dot pagination bar or null when <=1 page.
 */
export function WormPagination({
  totalDots,
  activeIndex,
  wormPillRef,
  onSelectDot,
  label = 'Carousel pagination',
  tone = 'primary',
}) {
  if (totalDots <= 1) return null;

  const pillToneClass = tone === 'accent' ? 'bg-accent' : 'bg-primary';

  return (
    <div className="mt-3 flex justify-center" role="navigation" aria-label={label}>
      <div className="relative inline-flex items-center gap-[10px]">
        <span
          ref={wormPillRef}
          aria-hidden="true"
          className={`pointer-events-none absolute left-0 top-1/2 z-10 h-2 w-2 -mt-1 origin-left rounded-pill will-change-transform ${pillToneClass}`}
          style={{ opacity: 0 }}
        />

        {Array.from({ length: totalDots }).map((_, idx) => {
          const isCurrent = idx === activeIndex;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectDot(idx)}
              aria-label={`Go to slide ${idx + 1} of ${totalDots}`}
              aria-current={isCurrent ? 'true' : undefined}
              className="relative flex h-6 w-2 items-center justify-center rounded-full focus-visible:outline-offset-4"
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-border transition-opacity duration-[var(--dur-fast)] ease-[var(--ease-out)]"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
