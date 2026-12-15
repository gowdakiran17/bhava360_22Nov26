import { catalogue, type Locale } from '../../../packages/i18n/src';
import type { Action } from '../../api/src/staff/policy';
import type { OperationScreen } from './operations-routes';

export const operationFeeds = {
  native: 'native/queue',
  remedies: 'remedies',
  notifications: 'notifications',
  payments: 'payments',
  requests: 'requests/list',
  staff: 'staff/role',
} satisfies Record<OperationScreen, Action>;

export function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function records(feed: unknown) {
  const items = Array.isArray(feed) ? feed : record(feed).items;
  return Array.isArray(items) ? items.map(record) : [];
}

export function string(value: unknown, fallback = '') {
  return typeof value === 'string' && value !== '' ? value : fallback;
}

export function staffDate(value: unknown, locale: Locale, time = false) {
  const date = new Date(string(value));
  if (!Number.isFinite(date.getTime())) return catalogue(locale)['admin.opsUnavailable'];
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-IN' : locale, {
    timeZone: 'Asia/Kolkata',
    ...(time ? { hour: 'numeric', minute: '2-digit' } : { weekday: 'short', month: 'short', day: 'numeric' }),
  }).format(date);
}

export function mapOperationRows(screen: OperationScreen, feed: unknown, locale: Locale, reviewLocale: 'kn' | 'hi' = 'kn') {
  const copy = catalogue(locale);
  const absent = copy['admin.opsUnavailable'];
  const en = catalogue('en');
  return records(feed).flatMap(item => {
    const id = string(item.id, string(item.entry, string(item.template_key, string(item.template_id))));
    if (!id || (screen === 'native' && item.locale !== reviewLocale)) return [];
    const status = string(item.status, absent);
    const key = string(item.i18n_key);
    const translations = record(item.translations);
    const languages = ['en', 'kn', 'hi'].filter(lang => string(translations[lang])).map(lang => lang.toUpperCase());
    const remedy = record(record(item.remedy).user_text);
    let cells: string[];
    let tone = '';
    switch (screen) {
      case 'native':
        cells = [key || string(item.entry_id, absent), Object.hasOwn(en, key) ? en[key as keyof typeof en] : absent,
          string(item.proposal, absent), key.split('.')[0] || absent,
          copy[item.state === 'approved' ? 'admin.opsApproved' : item.state === 'rejected' ? 'admin.opsRejected' : 'admin.opsReview']];
        tone = item.state === 'approved' ? 'green' : item.state === 'rejected' ? 'plum' : 'blue';
        break;
      case 'remedies':
        cells = [id, string(item.text, string(remedy[locale], absent)), item.remedy ? copy['admin.opsFree'] : absent, absent];
        break;
      case 'notifications':
        cells = [string(item.template_key, id), string(translations.en, string(item.text, absent)),
          languages.join(' · ') || absent, languages.length === 3 ? copy['admin.opsOn'] :
            languages.length && !languages.includes('HI') ? copy['admin.opsHiMissing'] : status];
        tone = languages.length === 3 ? 'green' : '';
        break;
      case 'payments':
        cells = [absent, absent, id, absent, status === 'paid' ? copy['admin.opsPaid'] : status];
        tone = status === 'paid' ? 'green' : '';
        break;
      case 'requests':
        cells = [absent, absent, item.kind === 'export' ? copy['admin.opsExport'] : item.kind === 'delete' ? copy['admin.opsDelete'] : absent,
          staffDate(item.due_at, locale), status === 'completed' ? copy['admin.opsDone'] : status === 'pending' ? copy['admin.opsPreparing'] : status];
        tone = status === 'completed' ? 'green' : 'blue';
        break;
      case 'staff':
        cells = [id, string(item.role, absent), item.enrolled === true ? copy['admin.opsOn'] : copy['admin.opsOff'], staffDate(item.last_active, locale)];
        break;
    }
    return [{ id: screen === 'remedies' ? id + '/' + string(item.key, 'main') : id, item, cells, tone }];
  });
}

export async function staffRequest(action: Action, options: { signal?: AbortSignal; csrf?: string; body?: object; query?: string } = {}): Promise<unknown> {
  const reply = await fetch('/staff/' + action + (options.query ? '?' + options.query : ''), {
    credentials: 'same-origin',
    cache: 'no-store',
    signal: options.signal,
    ...(options.body && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Staff-CSRF': options.csrf ?? '' },
      body: JSON.stringify(options.body),
    }),
  });
  if (reply.status === 401) window.location.replace('/');
  if (!reply.ok) throw new Error(String(reply.status));
  return reply.json();
}

export function dashboardCounts(value: unknown) {
  const feed = record(value);
  const states = records(feed.kb_states);
  const pending = records(feed.native_pending);
  const count = (value: unknown) => typeof value === 'number' ? value : undefined;
  return {
    active: count(feed.active_today),
    questions: count(feed.ask_today),
    waiting: Array.isArray(feed.kb_states)
      ? states.filter(item => item.state === 'in_review').reduce((sum, item) => sum + (count(item.count) ?? 0), 0)
      : undefined,
    pending: pending.some(item => (count(item.count) ?? 0) > 0),
    errors: count(feed.api_errors),
  };
}

const auditPrefixes = {
  auditAuth: ['login', 'verify', 'logout', 'recovery', 'auth'],
  auditKb: ['kb', 'copy', 'native', 'remedies'],
  auditAsk: ['ask', 'ai'],
  auditUsers: ['users', 'unmask', 'testers', 'requests'],
  auditInspector: ['inspector', 'fixtures'],
} as const;

export const auditAreas = ['auditAll', 'auditAuth', 'auditKb', 'auditAsk', 'auditUsers', 'auditInspector'] as const;

export function mapAuditRows(value: unknown, locale: Locale) {
  const copy = catalogue(locale);
  return records(value).map(item => {
    const action = string(item.action, copy['admin.opsUnavailable']);
    const group = action.split(/[/.]/, 1)[0];
    const area = Object.entries(auditPrefixes).find(([, prefixes]) => (prefixes as readonly string[]).includes(group))?.[0] as keyof typeof auditPrefixes | undefined;
    return {
      area,
      cells: [staffDate(item.created_at, locale, true), string(item.role, copy['admin.auditOther']),
        area ? copy[`admin.${area}`] : copy['admin.auditOther'], action],
    };
  });
}
