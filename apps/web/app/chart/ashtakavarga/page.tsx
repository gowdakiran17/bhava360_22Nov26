import type { TransitsSearchParams } from '../transits/locale';
import { renderTool } from '../tools/render';

export default function Page({ searchParams }: { searchParams: TransitsSearchParams }) {
  return renderTool('ashtakavarga', searchParams);
}
