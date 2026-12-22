/**
 * @file src/views/components/common/icon.view.jsx
 * @description Standardized Lucide icon wrapper enforcing consistent strokeWidth (1.75), currentColor, aria-hidden, and preset sizes across GAME DEALS.
 * @layer View
 * @usedBy All View components rendering UI icons.
 */

export const ICON_SIZES = Object.freeze({
  dense: 16,
  default: 20,
  tab: 24,
});

export const ICON_STROKE_WIDTH = 1.75;

/**
 * Renders a Lucide icon with uniform weight, sizing, currentColor inheritance, and hidden-from-AT defaults.
 * @param {object} props - Icon props.
 * @param {import('lucide-react').LucideIcon} props.icon - Lucide icon component.
 * @param {'dense'|'default'|'tab'|number} [props.size='default'] - Size preset ('dense'=16, 'default'=20, 'tab'=24) or explicit pixel size.
 * @param {number} [props.strokeWidth=1.75] - Uniform stroke width across the site.
 * @param {string} [props.color='currentColor'] - SVG stroke color.
 * @param {string} [props.className=''] - Optional color/transform utility classes (no gradients or glow).
 * @param {boolean|string} [props['aria-hidden']=true] - Hides decorative UI icons from screen readers by default.
 * @returns {JSX.Element|null} Rendered Lucide SVG icon.
 */
export function Icon({
  icon: IconComponent,
  size = 'default',
  strokeWidth = ICON_STROKE_WIDTH,
  color = 'currentColor',
  className = '',
  'aria-hidden': ariaHidden = true,
  ...rest
}) {
  if (!IconComponent) return null;
  const resolvedSize = typeof size === 'string' ? (ICON_SIZES[size] ?? ICON_SIZES.default) : size;

  return (
    <IconComponent
      size={resolvedSize}
      strokeWidth={strokeWidth}
      color={color}
      aria-hidden={ariaHidden}
      className={`shrink-0 ${className}`.trim()}
      {...rest}
    />
  );
}
