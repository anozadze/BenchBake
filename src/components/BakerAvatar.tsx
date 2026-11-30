import { BakerFigure, useAvatar, type Pose } from './characters';

/**
 * BakerAvatar — the player's baker in the Warm Bakery flat-2D direction (M12).
 *
 * The figure itself lives in characters.tsx (binding: benchbake-characters
 * skill — natural proportions, grip-correct hands, pose library). This wrapper
 * reads the persisted avatar variant from the store, so the same personalized
 * baker appears everywhere a baker figure is drawn (bakery counter, oven
 * scenes, start screen). Pure presentation.
 */
export function BakerAvatar({ pose = 'stand', size = 72 }: { pose?: Pose; size?: number }) {
  const variant = useAvatar();
  return (
    <svg
      viewBox="0 0 72 150"
      width={size}
      height={(size * 150) / 72}
      role="img"
      aria-label="Your baker, with your chosen hairstyle and apron"
      style={{ overflow: 'visible', display: 'block' }}
    >
      <BakerFigure variant={variant} pose={pose} />
    </svg>
  );
}
