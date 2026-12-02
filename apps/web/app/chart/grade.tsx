import { Icon } from '@bhava360/ui';
import type { Copy } from './sample';

export type Grade =
  | 'chartStrong'
  | 'steady'
  | 'chartGrowing'
  | 'takeCare'
  | 'chartGentle';

export function GradePill({ c, grade }: { c: Copy; grade: Grade }) {
  return (
    <b className="grade" data-grade={grade}>
      {grade === 'steady' || grade === 'chartGrowing' ? (
        <span className="half-disc" aria-hidden="true" />
      ) : (
        <Icon
          name={grade === 'chartStrong' ? 'Supportive' : 'Take care'}
          size={13}
        />
      )}
      {c[grade]}
    </b>
  );
}
