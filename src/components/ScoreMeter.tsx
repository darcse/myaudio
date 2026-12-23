const TICK_COUNT = 36;

interface ScoreMeterProps {
  score: number;
  size?: 'default' | 'small';
  className?: string;
}

export function ScoreMeter({ score, size = 'default', className = '' }: ScoreMeterProps) {
  const small = size === 'small';
  const litTicks = Math.min(TICK_COUNT, Math.max(0, Math.round((score / 100) * TICK_COUNT)));

  return (
    <div
      className={`flex items-center justify-between ${small ? 'h-3 gap-0.5' : 'h-5 gap-1'} ${className}`}
      aria-hidden
    >
      {Array.from({ length: TICK_COUNT }, (_, index) => {
        const lit = index < litTicks;
        const peak = index === litTicks - 1;
        const height = small
          ? peak
            ? 'h-3'
            : index % 5 === 0
              ? 'h-2'
              : 'h-[5px]'
          : peak
            ? 'h-[19px]'
            : index % 5 === 0
              ? 'h-3.5'
              : 'h-2';
        return (
          <i
            key={index}
            className={`block flex-1 rounded-[1px] ${small ? 'max-w-[2px]' : 'max-w-[3px]'} ${height}`}
            style={{
              background: lit
                ? 'var(--gold)'
                : 'color-mix(in srgb, var(--foreground) 22%, transparent)',
              boxShadow:
                peak && !small
                  ? '0 0 10px 2px color-mix(in srgb, var(--gold) 60%, transparent)'
                  : undefined,
            }}
          />
        );
      })}
    </div>
  );
}
