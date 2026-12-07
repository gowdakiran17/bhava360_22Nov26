import type { ToolView } from '../../../../api/src/consumer/chart-tool-types';
import { transitLocale, type TransitsSearchParams } from '../transits/locale';
import { ToolHub, ToolScreen } from './screens';
import { chartToolSample } from './sample';

export async function renderTool(view: ToolView | 'tools', params: TransitsSearchParams) {
  const props = await transitLocale(params);
  return view === 'tools' ? <ToolHub {...props} /> :
    <ToolScreen {...props} view={view} rows={chartToolSample(props.locale)[view]} />;
}
