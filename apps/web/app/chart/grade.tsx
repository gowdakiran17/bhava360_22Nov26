import { Icon } from '@bhava360/ui';
import type { Copy } from './model';

export type Grade =
  'chartStrong' | 'steady' | 'chartGrowing' | 'takeCare' | 'chartGentle';

export function GradePill({
  c,
  grade,
  label,
}: {
  c: Copy;
  grade: Grade | null;
  label?: string;
}) {
  if (!grade && !label) return null;
  return (
    <b className="grade" data-grade={grade}>
      {grade === null ? null : grade === 'steady' ||
        grade === 'chartGrowing' ? (
        <span className="half-disc" aria-hidden="true" />
      ) : (
        <Icon
          name={grade === 'chartStrong' ? 'Supportive' : 'Take care'}
          size={13}
        />
      )}
      {label ?? (grade ? c[grade] : null)}
    </b>
  );
}
