import styles from './LevelMeter.module.css';

/** Perceived intensity of the last session feedback, 1 (bad) → 3 (good). */
export type Level = 1 | 2 | 3;

export interface LevelMeterProps {
  level: Level;
  className?: string;
}

const BAR_HEIGHTS = [styles.bar1, styles.bar2, styles.bar3] as const;
const LIT_TONE: Record<Level, string> = {
  1: styles.lit1,
  2: styles.lit2,
  3: styles.lit3,
};

/**
 * Figma node 186:1614 — three ascending bars (10/14/18px) acting as a
 * traffic-light signal meter. Bars up to `level` are lit in the level's tone,
 * the remaining ones stay Cloud grey.
 */
export function LevelMeter({ level, className }: LevelMeterProps) {
  return (
    <span
      className={[styles.meter, className ?? ''].filter(Boolean).join(' ')}
      role="img"
      aria-label={`Livello ${level} di 3`}
    >
      {[1, 2, 3].map((index) => (
        <span
          key={index}
          className={[styles.bar, BAR_HEIGHTS[index - 1], index <= level ? LIT_TONE[level] : '']
            .filter(Boolean)
            .join(' ')}
        />
      ))}
    </span>
  );
}
