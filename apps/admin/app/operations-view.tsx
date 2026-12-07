'use client';

import type { ReactNode } from 'react';
import { catalogue, type Locale } from '../../../packages/i18n/src';

export const operationScreens = ['native', 'remedies', 'notifications', 'payments', 'requests', 'staff'] as const;
export type OperationScreen = typeof operationScreens[number];
type Copy = ReturnType<typeof catalogue>;
type Key = keyof Copy;

export const operationLayouts = {
  native: { title: 'admin.nativeTitle', subtitle: 'admin.nativeSubtitle', columns: ['admin.opsKey', 'admin.opsEnglish', 'admin.opsDraft', 'admin.opsScreen', 'admin.opsStatus'] },
  remedies: { title: 'admin.remediesTitle', subtitle: 'admin.remediesSubtitle', columns: ['admin.opsEntry', 'admin.opsPractice', 'admin.opsChecks', 'admin.opsStatus'], note: 'admin.remediesPolicy' },
  notifications: { title: 'admin.notificationsTitle', subtitle: 'admin.notificationsSubtitle', columns: ['admin.opsType', 'admin.opsTemplate', 'admin.opsLanguages', 'admin.opsStatus'], note: 'admin.notificationsPolicy' },
  payments: { title: 'admin.paymentsTitle', subtitle: 'admin.paymentsSubtitle', columns: ['admin.opsWhen', 'admin.opsUser', 'admin.opsItem', 'admin.opsAmount', 'admin.opsStatus'] },
  requests: { title: 'admin.requestsTitle', subtitle: 'admin.requestsSubtitle', columns: ['admin.opsOpened', 'admin.opsUser', 'admin.opsType', 'admin.opsDue', 'admin.opsStatus'] },
  staff: { title: 'admin.staffTitle', subtitle: 'admin.staffSubtitle', columns: ['admin.opsStaff', 'admin.opsRole', 'admin.ops2fa', 'admin.opsLastActive'] },
} satisfies Record<OperationScreen, { title: Key; subtitle: Key; columns: Key[]; note?: Key }>;

export type OperationRow = { id: string; cells: ReactNode[] };
export type OperationViewProps = {
  screen: OperationScreen;
  locale: Locale;
  rows: OperationRow[];
  tools?: ReactNode;
  actions?: ReactNode;
  section?: ReactNode;
  notice?: ReactNode;
};

export function OperationView({ screen, locale, rows, tools, actions, section, notice }: OperationViewProps) {
  const copy = catalogue(locale);
  const layout = operationLayouts[screen];
  return <>
    <header className="heading"><h1>{copy[layout.title]}</h1><p>{copy[layout.subtitle]}</p></header>
    <div className="stack operational-view">
      {tools}
      {screen === 'payments' && <div className="columns cols3">
        {(['admin.paymentsOrders', 'admin.paymentsEntitlements', 'admin.paymentsReplays'] as const).map(label =>
          <section key={label} className="card"><b>{copy[label]}</b><p>{copy['admin.comingSoon']}</p>
            {label === 'admin.paymentsReplays' && <small>{copy['admin.paymentsNoDouble']}</small>}
          </section>)}
      </div>}
      <section className="card">
        <div className="table"><table>
          <thead><tr>{layout.columns.map(key => <th key={key} scope="col">{copy[key]}</th>)}</tr></thead>
          <tbody>{rows.map(row => <tr key={row.id}>{row.cells.map((cell, column) => <td key={column}>{cell}</td>)}</tr>)}</tbody>
        </table></div>
        {notice ?? (rows.length === 0 && <p role="status">{copy['admin.comingSoon']}</p>)}
        {'note' in layout && <p className="footnote">{copy[layout.note]}</p>}
      </section>
      {screen === 'staff' && <section className="card"><h2>{copy['admin.opsJobs']}</h2>{section ?? <p>{copy['admin.comingSoon']}</p>}</section>}
      {actions}
    </div>
  </>;
}
