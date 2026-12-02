'use client';

import { catalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon, Icon } from '@bhava360/ui';
import './planning-segment.css';

export function PlanningSegment({
  active,
  plannerHref,
  panchangHref,
  locale,
}: {
  active: 'planner' | 'panchang';
  plannerHref: string;
  panchangHref: string;
  locale: Locale;
}) {
  const c = catalogue(locale);
  const tabs = [
    {
      id: 'planner',
      href: plannerHref,
      label: c.panPlanner,
      icon: <Icon name="planning" size={14} />,
    },
    {
      id: 'panchang',
      href: panchangHref,
      label: c.panTitle,
      icon: <GlyphIcon name="moon" size={16} />,
    },
  ] as const;
  return (
    <div
      className="planning-segment"
      role="tablist"
      aria-label={c.navPlanning}
      onKeyDown={(event) => {
        const tabs = Array.from(event.currentTarget.querySelectorAll('a'));
        const current = tabs.indexOf(event.target as HTMLAnchorElement);
        if (current < 0) return;
        if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
          event.preventDefault();
          const next =
            event.key === 'Home'
              ? 0
              : event.key === 'End'
                ? tabs.length - 1
                : 1 - current;
          tabs[next].focus();
        } else if (event.key === ' ') {
          event.preventDefault();
          tabs[current].click();
        }
      }}
    >
      {tabs.map(({ id, href, label, icon }) => (
        <a
          key={id}
          href={href}
          role="tab"
          aria-selected={active === id}
          tabIndex={active === id ? 0 : -1}
        >
          {icon} {label}
        </a>
      ))}
    </div>
  );
}
