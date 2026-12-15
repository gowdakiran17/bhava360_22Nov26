import { chartToolsCatalogue } from '@bhava360/i18n';
import type { ToolView } from '../../../../api/src/consumer/chart-tool-types';
import { transitLocale, type TransitsSearchParams } from '../transits/locale';
import { LiveTool, LiveToolHub } from './live';
import { ToolHub, ToolScreen } from './screens';
import { chartToolSample } from './sample';

export async function renderTool(view: ToolView | 'tools', params: TransitsSearchParams) {
  const props = await transitLocale(params);
  if (!props.sample) return view === 'tools' ? <LiveToolHub {...props} /> : <LiveTool {...props} view={view} />;
  if (view === 'tools') {
    const copy = chartToolsCatalogue(props.locale);
    const language = props.locale === 'en' ? 'en-GB' : props.locale;
    const date = new Intl.DateTimeFormat(language, { month: 'short', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(Date.UTC(2030, 0, 28)));
    const { catalogue } = await import('@bhava360/i18n');
    return <ToolHub {...props}
      period={copy.periodUntil.replace('{planet}', catalogue(props.locale).chartJupiter).replace('{date}', date)} />;
  }
  return <ToolScreen {...props} view={view} rows={chartToolSample(props.locale)[view]} />;
}
