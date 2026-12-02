'use client';
import { useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import {
  Avatar,
  Button,
  Card,
  DatePicker,
  EmptyState,
  GlyphIcon,
  ListGroup,
  ListRow,
  AppBar,
  BottomNav,
  SectionHeader,
  Select,
  Tabs,
  TextField,
  Toggle,
  useToast,
  glyphs,
  type GlyphName,
} from '@bhava360/ui';
export function Showcase({
  locale,
  openProfiles,
}: {
  locale: Locale;
  openProfiles: () => void;
}) {
  const c = catalogue(locale),
    [checked, setChecked] = useState(true),
    [tab, setTab] = useState('today'),
    toast = useToast();
  return (
    <>
      <AppBar
        variant="page"
        title={c.dsList}
        backLabel={c.dsBack}
        onBack={() => document.getElementById('gallery-top')?.scrollIntoView()}
      />
      <Card title={c.dsList}>
        <ListGroup label={c.dsList}>
          <ListRow
            title={c.dsSwitch}
            icon={<Avatar name="Asha" size="sm" />}
            onClick={openProfiles}
          />
          <ListRow
            title={c.devGalleryAlerts}
            icon={<GlyphIcon name="bell" />}
            end={
              <Toggle
                label={c.devGalleryAlerts}
                checked={checked}
                onChange={setChecked}
              />
            }
          />
        </ListGroup>
      </Card>
      <Card>
        <SectionHeader title={c.dsFields} />
        <div className="stack">
          <TextField label={c.dsName} />
          <DatePicker label={c.dsDate} />
          <Select label={c.devGalleryProfile}>
            {['Asha', 'Ravi', 'Meera', 'Kabir', 'Dev'].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </Select>
          <div className="cluster">
            <Button onClick={() => toast(c.dsSaved)}>{c.dsSave}</Button>
            <Button variant="ghost" onClick={openProfiles}>
              {c.dsSwitch}
            </Button>
            <Button disabled>{c.devGalleryDisabled}</Button>
            <Button loading>{c.devGalleryLoading}</Button>
          </div>
        </div>
      </Card>
      <Card title={c.devGalleryState}>
        <details className="control-states">
          <summary>{c.dsDetails}</summary>
          <div className="stack">
            <div className="cluster">
              {(['sm', 'md', 'xl'] as const).map((size) => (
                <Avatar key={size} size={size} name="Asha" />
              ))}
            </div>
            <TextField label={c.dsName} error={c.invalid} />
            <TextField label={c.dsName} disabled />
            <Select disabled label={c.devGalleryDisabled}>
              <option>{c.devGalleryOption}</option>
            </Select>
            <DatePicker disabled label={c.dsDate} />
            <Toggle
              disabled
              label={c.devGalleryDisabled}
              checked={false}
              onChange={() => {}}
            />
            <Button
              variant="secondary"
              onClick={() =>
                toast(c.dsSaved, { label: c.dsSwitch, onClick: openProfiles })
              }
            >
              {c.dsSave}
            </Button>
          </div>
        </details>
      </Card>
      <Card title={c.dsDetails}>
        <Tabs
          label={c.dsDetails}
          value={tab}
          onChange={setTab}
          items={[
            {
              key: 'today',
              label: c.today,
              panel: <EmptyState title={c.dsEmpty} />,
            },
            { key: 'week', label: c.thisWeek, panel: c.comingSoon },
          ]}
        />
      </Card>
      <BottomNav
        label={c.devGalleryNav + ' · ' + c.dsList}
        active="home"
        hrefs={{
          home: '#gallery-top',
          chart: '#areas',
          planning: '#week',
          ask: '#controls',
          more: '#appearance',
        }}
        labels={{
          home: c.navHome,
          chart: c.navChart,
          planning: c.navPlanning,
          ask: c.navAsk,
          more: c.navMore,
        }}
      />
      <Card title={c.dsGlyphs}>
        <div className="ds-glyphs">
          {(Object.keys(glyphs) as GlyphName[])
            .filter((n) => n !== 'spark')
            .map((n) => (
              <GlyphIcon key={n} name={n} />
            ))}
        </div>
      </Card>
    </>
  );
}
