'use client';

import { useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Button } from '@bhava360/ui';
import { FlowShell } from '../../../more/compatibility/flow';
import { MatchBand, MatchPicker, MatchResults, type MatchResult } from '../../../more/compatibility/match-view';
import { FamilyDayView, FamilyList } from '../../../more/me/family/family-view';

export function FlowPreview({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  const [screen, show] = useState<'picker' | 'result' | 'gana' | 'nadi' | 'family' | 'day'>('picker');
  const people = [
    { id: 'asha', name: c.moreSampleName, relation: c.peopleSelf, detail: c.compatAshaBirth },
    { id: 'ravi', name: c.compatRavi, relation: c.peoplePartner, detail: c.meMysuru },
    { id: 'dev', name: 'Dev', relation: c.peopleFriend, detail: c.familyUnknown },
  ];
  const [first, setFirst] = useState('asha');
  const [second, setSecond] = useState('ravi');
  const result: MatchResult = {
    title: new Intl.ListFormat(locale, { style: 'short' }).format([first, second].map(id => people.find(person => person.id === id)!.name)),
    lead: c.matchWarmLead, overview: c.matchWarmBody, tone: 'Supportive', sameNadi: true, ganaDetail: c.matchSampleGana, ganaHeading: c.matchGanaLead,
    aiLine: c.matchSampleAi,
    bands: {
      varna: { tone: 'Supportive', summary: c.matchVarnaLine }, vashya: { tone: 'Steady', summary: c.matchVashyaLine },
      tara: { tone: 'Supportive', summary: c.matchTaraLine }, yoni: { tone: 'Supportive', summary: c.matchYoniLine },
      'graha-maitri': { tone: 'Supportive', summary: c.matchMaitriLine }, gana: { tone: 'Take care', summary: c.matchGanaLine },
      bhakoot: { tone: 'Supportive', summary: c.matchBhakootLine }, nadi: { tone: 'Take care', summary: c.matchNadiLine },
    },
  };
  const name = 'Kabir';
  const dayTitle = c.familyDay.replace('{name}', name);
  const titles = { picker: c.moreCompatibility, result: result.title, gana: c.compatTemperament,
    nadi: c.matchNadiTitle, family: c.familyFriends, day: dayTitle };
  const back = () => show(screen === 'gana' || screen === 'nadi' ? 'result' : screen === 'day' ? 'family' : 'picker');
  return <FlowShell locale={locale} title={titles[screen]} back={back} tab={screen === 'day' ? 'home' : 'more'}
    footer={screen === 'picker' && <Button onClick={() => show('result')}>{c.matchCheck}</Button>}>
    {screen === 'picker' && <MatchPicker locale={locale} people={people} first={first} second={second}
      onFirst={setFirst} onSecond={setSecond} onAdd={() => show('family')} />}
    {screen === 'result' && <MatchResults locale={locale} result={result} onBand={show} onShare={() => {}} />}
    {(screen === 'gana' || screen === 'nadi') && <MatchBand locale={locale} factor={screen} result={result} back={back} />}
    {screen === 'family' && <FamilyList locale={locale} rows={people.map(person => ({
      ...person, label: [person.name, person.relation].join(' · '), badge: person.id === first ? c.peopleSelf : undefined,
    }))} onMember={() => show('day')} onAdd={() => {}} onCompare={() => show('picker')} />}
    {screen === 'day' && <FamilyDayView locale={locale} day={{
      title: dayTitle, date: new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
        .format(new Date('2026-12-07T12:00:00Z')) + ' · ' + name,
      heading: c.familyRevision, tone: 'Steady', toneLabel: c.familySteadyDay, detail: c.familySampleDay,
      rows: [
        { title: c.familyStudy, tone: 'Supportive', detail: c.familyBest.replace('{time}', new Intl.DateTimeFormat(locale, {
          hour: 'numeric', minute: '2-digit', timeZone: 'UTC',
        }).formatRange(new Date('2026-12-07T09:20:00Z'), new Date('2026-12-07T10:45:00Z'))) },
        { title: c.familySports, tone: 'Steady', detail: c.familyAfterSchool },
        { title: c.familyVisit, tone: 'Steady', detail: c.familyMorning },
      ],
    }} switchLabel={c.familySwitchTo.replace('{name}', name)}
      compareLabel={c.familyCompareWith.replace('{name}', c.moreSampleName)} onSwitch={back} onCompare={() => show('picker')} />}
  </FlowShell>;
}
