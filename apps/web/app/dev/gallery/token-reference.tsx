'use client';
import { useState, type SyntheticEvent } from 'react';
export function TokenReference({ title }: { title: string }) {
  const [values, setValues] = useState<[string, string][]>([]);
  function read(event: SyntheticEvent<HTMLDetailsElement>) {
    if (!event.currentTarget.open) return;
    const styles = getComputedStyle(event.currentTarget);
    setValues(
      Array.from(styles)
        .filter((key) => key.startsWith('--') && !key.startsWith('--next'))
        .sort()
        .map((key) => [key, styles.getPropertyValue(key).trim()]),
    );
  }
  return (
    <details className="token-reference" onToggle={read}>
      <summary>{title}</summary>
      <dl>
        {values.map(([key, value]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
