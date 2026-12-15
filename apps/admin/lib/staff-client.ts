export const reviewEntry = 'vedic.transits.chandrashtama-day';
const csrfKey = 'bhava-staff-csrf';

export type DashboardData = {
  native_pending?: { locale: string; count: number }[];
  kb_states?: { state: string; count: number }[];
  unindexed_drafts?: number;
  open_requests?: number;
  failed_jobs?: number;
  ai_guardrail_hits?: string;
  fixture_benchmark?: string;
  flag_drift?: string;
};
export type UserRow = { id: string; profile_id: string | null; identity: 'masked'; deactivated: boolean };
export type InspectorData = {
  user_saw: null;
  staff_evidence: { engine: string; lagna_facts: string };
};
export type AiRow = { id: string; model: string; provider: string; prompt_reference: string; created_at: string };
export type KnowledgeEntry = {
  id?: string;
  entry?: string;
  title?: string;
  system?: string;
  approval?: string;
  user_text?: Record<string, string>;
  text?: string | null;
};
export type FlagRow = { key: string; value: boolean | string };
export type AuditRow = { actor_id: string; role: string; action: string; reason: string; created_at: string };

type Payloads = {
  dashboard: DashboardData;
  users: UserRow[];
  inspector: InspectorData;
  ask: AiRow[];
  kb: string[];
  'kb/KB-214': KnowledgeEntry;
  flags: FlagRow[];
  audit: AuditRow[];
};
export type StaffScreen = keyof Payloads;
export type StaffView = {
  [S in StaffScreen]: { screen: S; data: Payloads[S] }
}[StaffScreen];

type Status = 'signin' | 'unavailable';
type Result<T> = { status: Status } | { status: 'ready'; data: T };

async function call<T>(
  action: string,
  options: { body?: object; csrf?: string; signal?: AbortSignal } = {},
): Promise<Result<T>> {
  try {
    const response = await fetch('/staff/' + action, {
      method: options.body ? 'POST' : 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      signal: options.signal,
      ...(options.body && {
        headers: {
          'Content-Type': 'application/json',
          ...(options.csrf && { 'X-Staff-CSRF': options.csrf }),
        },
        body: JSON.stringify(options.body),
      }),
    });
    if (!response.ok) {
      if (response.status === 401) return { status: 'signin' };
      return { status: 'unavailable' };
    }
    return { status: 'ready', data: await response.json() as T };
  } catch {
    return { status: 'unavailable' };
  }
}

export function staffLogin(email: string, password: string) {
  return call<{ next: 'totp'; enrollment_secret?: string }>('login', { body: { email, password } });
}

export async function staffVerify(code: string) {
  const result = await call<{ csrf: string; recovery_codes?: string[] }>('verify', { body: { code } });
  if (result.status === 'ready') sessionStorage.setItem(csrfKey, result.data.csrf);
  return result;
}

type Screens = { [S in StaffScreen]: (signal?: AbortSignal) => Promise<Result<Payloads[S]>> };
const screens: Screens = {
  dashboard: signal => call('dashboard', { signal }),
  users: signal => call('users', { signal }),
  inspector: signal => call('inspector', {
    // Canonical ID for the approved synthetic Asha inspector. The API checks its fixture scope.
    body: { id: 'cdbf6831-b32d-da17-7852-611029ac9870' },
    csrf: sessionStorage.getItem(csrfKey) ?? undefined,
    signal,
  }),
  ask: signal => call('ai', {
    body: { reason: 'Review AI generation metadata' },
    csrf: sessionStorage.getItem(csrfKey) ?? undefined,
    signal,
  }),
  kb: async signal => {
    const result = await call<string[]>('kb', { signal });
    if (result.status !== 'ready' || result.data.includes(reviewEntry)) return result;
    const alias = await call<string[]>('kb?prefix=' + encodeURIComponent(reviewEntry), { signal });
    if (alias.status !== 'ready') return alias;
    return { status: 'ready', data: [...result.data, ...alias.data.filter(id => id === reviewEntry)] };
  },
  'kb/KB-214': signal => call('kb?entry=' + encodeURIComponent(reviewEntry), { signal }),
  flags: signal => call('flags', { signal }),
  audit: signal => call('audit', { signal }),
};

export function isStaffScreen(screen: string): screen is StaffScreen {
  return Object.hasOwn(screens, screen);
}

export async function loadStaffScreen(screen: StaffScreen, signal?: AbortSignal): Promise<{ status: Status } | StaffView> {
  const result = await screens[screen](signal);
  if (result.status !== 'ready') return result;
  return { screen, data: result.data } as StaffView;
}
