import type { ReactNode } from 'react';

export function Badge({
  children,
  tone = 'vedic',
}: {
  children: ReactNode;
  tone?: string;
}) {
  return (
    <span className="reports-badge" data-tone={tone}>
      {children}
    </span>
  );
}

export function AiBadge({ label }: { label: string }) {
  return <Badge tone="outlined">{label}</Badge>;
}
