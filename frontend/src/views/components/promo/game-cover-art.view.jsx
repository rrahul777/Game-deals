/**
 * @file src/views/components/promo/game-cover-art.view.jsx
 * @description Renders local free game cover artwork with resilient high-contrast fallback cover card when an image is unavailable.
 * @layer View
 * @usedBy FreeGameModalView and FreeGiftCartItemView.
 */

import { Gamepad2 } from 'lucide-react';
import { useState } from 'react';
import { resolveMediaUrl } from '../../../services/api.service.js';
import { Icon } from '../common/icon.view.jsx';

/**
 * Renders crisp game cover artwork with automatic fallback to a high-contrast themed cover card.
 * @param {object} props - Component props.
 * @param {import('../../../models/free-game.model.js').FreeGame} props.game - Free game metadata.
 * @param {string} [props.className=''] - Sizing / rounding classes.
 * @param {boolean} [props.compact=false] - Uses compact fallback typography for small thumbnails.
 * @returns {JSX.Element} Game cover artwork container.
 */
export function GameCoverArt({ game, className = '', compact = false }) {
  const [failedSrc, setFailedSrc] = useState('');
  const coverSrc = resolveMediaUrl(game?.coverImage);
  const showImage = Boolean(coverSrc) && failedSrc !== coverSrc;
  const accent = game?.accentColor || '#7C5CFF';

  return (
    <div
      className={`relative overflow-hidden bg-[#0B0D12] select-none ${className}`}
      style={{
        backgroundImage: `radial-gradient(circle at 50% 35%, ${accent}40, transparent 70%)`,
      }}
    >
      {showImage ? (
        <img
          src={coverSrc}
          alt={`${game.title} cover artwork`}
          width={240}
          height={320}
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(coverSrc)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="relative flex h-full w-full flex-col items-center justify-center gap-1.5 border border-white/10 p-2 text-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1"
            style={{ backgroundColor: accent }}
          />
          <span
            className="flex items-center justify-center rounded-full border border-white/15 bg-black/50 p-2"
            style={{ color: accent }}
          >
            <Icon icon={Gamepad2} size={compact ? 'dense' : 24} />
          </span>
          {!compact && (
            <>
              <span className="line-clamp-2 font-heading text-xs font-bold leading-tight text-white">
                {game?.title}
              </span>
              <span
                className="font-mono text-[10px] uppercase tracking-wider"
                style={{ color: accent }}
              >
                {game?.genre || 'Digital Key'}
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
