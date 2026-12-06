"""Integration checks on the JSON an engine reads. Run after build.py."""
import hashlib
from tempfile import TemporaryDirectory
import json
import re
from pathlib import Path
import unittest

from jsonschema import Draft202012Validator

from build import HERE, SYSTEMS, Messages, snapshot, schema_name, token, source_revision, encoded, publish


class EngineExport(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        folder = HERE.parent/'dist-json'
        cls.files = {p.relative_to(folder).as_posix():p.read_bytes() for p in folder.rglob('*.json')}
        cls.docs = {p:json.loads(data) for p,data in cls.files.items()}
        cls.manifest = cls.docs['manifest.json']
        cls.source = snapshot(source_revision('HEAD'))
        cls.rules = {d['id']:d for d in cls.source.values() if isinstance(d,dict) and 'system' in d and 'rule' in d}
        cls.rows = {key:r for s in SYSTEMS for key,r in cls.docs[f'admin/{s}.json']['rules'].items()}
        cls.routes = cls.docs['admin/routing.json']['routes']
        aliases = cls.source['governance/review/rule-aliases.yaml']
        cls.aliases = aliases['evidence_aliases']
        cls.copies = aliases['copy_aliases']

    def test_tier1_transit_modifiers_and_gates_remain_private(self):
        activation = 'vedic/yogas/activation.yaml'
        resource = self.docs['admin/vedic.json']['resources'][activation]
        self.assertEqual(resource['visibility'], 'admin-only')
        self.assertNotIn('user_text', resource)
        transit_gates = ('kantaka-kendras', 'saturn-degree-phase', 'vipareeta-vedha')
        node_modifiers = [f'{node}-moon-house-{house}' for node in ('rahu', 'ketu') for house in range(1, 13)]
        public = self.docs['public/vedic.json']['readings']
        for slug in (*transit_gates, *node_modifiers):
            rid = f'vedic.transits.{slug}'
            with self.subTest(rid=rid):
                row = self.rows[rid]
                self.assertIsNone(row['public_key'])
                self.assertNotIn(token('p', rid), public)
                for route, ids in self.routes.items():
                    if route != 'screen/admin-tester':
                        self.assertNotIn(rid, ids, route)
                if slug in transit_gates:
                    self.assertIsNone(self.rules[rid]['user_text'])
                else:
                    self.assertEqual(row['rule']['evidence']['weight_class'], 'modifier')
        axis = 'vedic.transits.nodal-axis'
        self.assertIn(self.rows[axis]['public_key'], public)
        self.assertEqual(self.rules[axis]['evidence']['direction'], 'context')

    def test_pythagorean_cycle_area_map_and_localized_readings(self):
        path = 'numerology/areas.yaml'
        resource = self.docs['admin/numerology.json']['resources'][path]
        self.assertEqual(resource['visibility'], 'admin-only')
        self.assertNotIn('user_text', resource)
        for name, data in self.files.items():
            if name.startswith('public/'):
                self.assertNotIn(resource['limit'].encode(), data, name)
                self.assertNotIn(path.encode(), data, name)
        readings = self.docs['public/numerology.json']['readings']
        for row in resource['values'].values():
            for rid in row['readings'].values():
                key = readings[self.rows[rid]['public_key']]['user_text']
                for loc in ('en', 'kn', 'hi'):
                    self.assertEqual(self.docs[f'public/locales/{loc}.json']['messages'][key],
                                     self.rules[rid]['user_text'][loc])

    def test_western_area_map_is_private(self):
        path = 'western/areas.yaml'
        resource = self.docs['admin/western.json']['resources'][path]
        self.assertEqual(resource['visibility'], 'admin-only')
        self.assertNotIn('user_text', resource)
        areas = self.source['life-areas/catalog.yaml']['areas']
        for group in ('planet_fallback', 'house_areas'):
            for values in resource[group].values():
                self.assertTrue(values and set(values) <= areas.keys())
        for name, data in self.files.items():
            if name.startswith('public/'):
                for marker in (path, token('p', path), resource['selection']):
                    self.assertNotIn(marker.encode(), data, name)

    def test_western_point_and_empty_state_labels(self):
        labels = self.docs['admin/western.json']['resources']['western/profile.yaml']['display_labels']
        readings = self.docs['public/western.json']['readings']
        messages = {loc: self.docs[f'public/locales/{loc}.json']['messages'] for loc in ('en', 'kn', 'hi')}
        points = 'sun moon mercury venus mars jupiter saturn uranus neptune pluto asc mc north-node south-node fortune chiron'.split()
        bindings = {labels['natal_point'].replace('<point>', p): 'western.natal-point-shown' for p in points}
        for key, fact in [('point_unavailable_fortune', 'point-unavailable'),
                          ('point_unavailable_chiron', 'point-unavailable'), ('empty_period', 'horoscope-empty'),
                          ('return_no_location', 'return-location-missing')]:
            bindings[labels[key]] = 'western.' + fact
        self.assertEqual(len(bindings), 20)
        for rule_id, fact in bindings.items():
            with self.subTest(rule_id=rule_id):
                rule = self.rules[rule_id]
                self.assertEqual(rule['conditions']['all'], [dict(fact=fact, op='eq', value=True)])
                key = readings[self.rows[rule_id]['public_key']]['user_text']
                for locale, bundle in messages.items():
                    self.assertEqual(bundle[key], rule['user_text'][locale])
                if fact == 'western.natal-point-shown':
                    # Synastry looks up a label by its English spelling. Every match
                    # must give the same translation regardless of message order.
                    for other, text in messages['en'].items():
                        if text == messages['en'][key]:
                            for bundle in messages.values():
                                self.assertEqual(bundle[other], bundle[key])

    def test_western_transit_labels_and_slots(self):
        from string import Formatter
        from public_copy import check_text
        labels = self.docs['admin/western.json']['resources']['western/profile.yaml']['display_labels']
        readings = self.docs['public/western.json']['readings']
        slots = {'contact': ['mover', 'aspect', 'target'], 'transit_house': ['mover', 'house'],
                 'exact_time': ['time']}
        groups = {'aspect_verb': 'conjunction sextile square trine opposition quincunx'.split(),
                  'mover': 'sun moon mercury venus mars jupiter saturn uranus neptune pluto'.split(),
                  'house': [str(i) for i in range(1, 13)]}
        for group, keys in groups.items():
            self.assertEqual(set(labels[group]), set(keys))
        for group in (*groups, *slots, 'asc_display'):
            ids = labels[group].values() if group in groups else [labels[group]]
            fact = 'house-shown' if group in ('house', 'transit_house') else (
                'exact-time-shown' if group == 'exact_time' else 'contact-named')
            for rid in ids:
                rule = self.rules[rid]
                self.assertEqual(rule['conditions'], {'all': [dict(fact='western.' + fact, op='eq', value=True)]})
                self.assertEqual(rule['approval'], 'draft')
                self.assertEqual(rule['native_review'], {'kn': 'pending', 'hi': 'pending'})
                key = readings[self.rows[rid]['public_key']]['user_text']
                for loc in ('en', 'kn', 'hi'):
                    text = self.docs[f'public/locales/{loc}.json']['messages'][key]
                    self.assertEqual(text, rule['user_text'][loc])
                    self.assertCountEqual([field for _,field,_,_ in Formatter().parse(text) if field],
                                          slots.get(group, []))
        asc = self.rules[labels['natal_point'].replace('<point>', 'asc')]['user_text']
        self.assertEqual(asc['en'], 'self-expression point')
        self.assertEqual(self.rules[labels['asc_display']]['user_text'], self.rules['western.labels.natal-point-asc']['user_text'])
        for field, text in [(labels['house']['2'], 'first house'), ('unrelated', 'first house'),
                            (labels['house']['1'], 'A reading about the first house')]:
            with self.assertRaises(ValueError):
                check_text(text, field, 'en')

    def test_western_synastry_caption_and_internal_overlays(self):
        from string import Formatter
        rid = 'western.labels.synastry-pair'
        row = self.rows[rid]
        key = self.docs['public/western.json']['readings'][row['public_key']]['user_text']
        for locale in ('en', 'kn', 'hi'):
            template = self.docs[f'public/locales/{locale}.json']['messages'][key]
            self.assertEqual(template, self.rules[rid]['user_text'][locale])
            self.assertCountEqual([name for _,name,_,_ in Formatter().parse(template) if name],
                                  ['a_name','a_planet','b_name','b_planet'])
        resource = self.docs['admin/western.json']['resources']['western/synastry/overlays.yaml']
        self.assertEqual(resource['visibility'], 'admin-only')
        self.assertNotIn('user_text', resource)
        self.assertEqual(set(resource['house_themes']), {str(i) for i in range(1,13)})
        self.assertEqual(set(resource['planet_themes']), set('sun moon mercury venus mars jupiter saturn uranus neptune pluto'.split()))

    def test_held_krs_batch(self):
        ids = self.source['governance/review/identifiers.yaml']['krs_batch_1']
        self.assertEqual(len(ids), 38)
        for rid in ids:
            system = rid.split('.')[0]
            self.assertIsNone(self.rows[rid]['public_key'])
            self.assertNotIn(token('p',rid), self.docs[f'public/{system}.json']['readings'])
            for locale in self.manifest['locales']['required'] + self.manifest['locales']['planned']:
                self.assertNotIn(token('m',rid), self.docs[f'public/locales/{locale}.json']['messages'])

    def test_held_krs_nadi(self):
        ids = self.source['governance/review/identifiers.yaml']['krs_nadi_batch_1']
        self.assertEqual(len(ids), 10)
        self.assertNotIn('krs-nadi', self.manifest['conventions'])
        for rid in ids:
            row = self.rows[rid]
            self.assertIsNone(row['public_key'])
            markers = [rid, token('p', rid), token('m', rid), 'krs-nadi-v1']
            preview = self.source['nadi/krs-nadi/' + rid.split('.')[-1] + '.yaml'].get('user_text')
            self.assertEqual(row['rule'].get('preview_text'), preview)
            markers.extend((preview or {}).values())
            for pair in row['rule']['krs'].get('pair_lines', []):
                markers.extend(pair[lang] for lang in ('en', 'kn', 'hi'))
            for name, data in self.files.items():
                if name.startswith('public/'):
                    for marker in markers:
                        self.assertNotIn(marker.encode(), data, name)

    def test_held_nakshatra_nadi(self):
        from copy import deepcopy
        from build import compile_files
        for name, data in self.files.items():
            if name.startswith('public/'):
                for marker in (b'nadi.nakshatra-nadi.', b'Nakshatra Nadi', b'Dr. Dinesh', b'nadi.nn.'):
                    self.assertNotIn(marker, data, name)
        self.assertNotIn('nakshatra-nadi', self.manifest['conventions'])
        held = 'glossary/entries/nakshatra-nadi.yaml'
        self.assertNotIn(token('p', held), self.docs['public/catalog.json']['entries'])
        source = deepcopy(self.source)
        source['shared/conventions/profiles.yaml']['calculation_profiles']['nakshatra-nadi']['enabled'] = True
        with self.assertRaisesRegex(ValueError, 'held pending method review'):
            compile_files(source, 'held-gate-probe')

    def test_optional_modern_study_gate(self):
        from copy import deepcopy
        from build import compile_files
        off = self.docs['public/lal-kitab.json']['readings']
        self.assertEqual(off, {})
        key = 'lal-kitab.placements.saturn-house-3'
        source = deepcopy(self.source)
        source['shared/conventions/profiles.yaml']['calculation_profiles']['modern-study-v1']['enabled'] = True
        with self.assertRaisesRegex(ValueError, 'native review sign-off'):
            compile_files(source, '0'*40)
        for path, item in source.items():
            if path.startswith('lal-kitab/'):
                item.update(native_review_needed=False, native_review=dict(kn='approved',hi='approved'))
        # Even one missing locale sign-off keeps the whole module gated.
        review = source['lal-kitab/varshphal/year-house.yaml']['native_review']
        del review['kn']
        with self.assertRaisesRegex(ValueError, 'native review sign-off'):
            compile_files(source, '0'*40)
        review['kn'] = 'approved'
        with self.assertRaisesRegex(ValueError, 'verified annual edition'):
            compile_files(source, '0'*40)
        # Synthetic in-memory edition exercises the release path without publishing unsourced placements.
        table = source['lal-kitab/varshphal/annual.yaml']
        edition = table['edition']
        table.update(verification='verified',edition_rows={
            i:dict(edition=edition,locator=str(i),verification='verified',houses=list(range(1,13)))
            for i in range(1,121)})
        with self.assertRaisesRegex(ValueError,'placement lacks'):
            compile_files(source, '0'*40)
        for d in source.values():
            if isinstance(d,dict) and d.get('system')=='lal-kitab' and d.get('topic')=='placements':
                d['placement_source_status']='verified'
                d['sources'].append(dict(edition=edition,verification='verified',other_locator='test row'))
        table['edition_rows'][120]['edition']='other-edition'
        with self.assertRaisesRegex(ValueError,'annual row lacks'):
            compile_files(source, '0'*40)
        table['edition_rows'][120]['edition']=edition
        files, _ = compile_files(source, '0'*40)
        readings = files['public/lal-kitab.json']['readings']
        self.assertEqual(readings[token('p',key)]['remedy']['cost'],'free')
        path = 'lal-kitab/placements/saturn-house-3.yaml'
        source[path]['remedy']['user_text']['en'] = 'Purchase an object.'
        with self.assertRaisesRegex(ValueError, 'Unscreened modern practice'):
            compile_files(source, '0'*40)

    def test_composer_variants_and_slots_survive_export(self):
        path = 'modules/home/composer.yaml'
        messages = self.source[path]['messages']
        slots = {
            'agreement': ['area'], 'gentle-conflict': ['area'], 'quiet-day': [],
            'quiet-week': [], 'quiet-month': [], 'best-time': ['start', 'end'],
            'avoid-window': ['start', 'end'], 'add-birth-time': [],
            'headline-boundary': ['date'],
            'go-gently-day': ['day'], 'best-days': ['day1', 'day2', 'area'],
            'numerology-support': ['area'], 'lunation-new': ['target'],
            'lunation-full': ['target'], 'month-area': ['area'],
        }
        expected = {f'{k}-{i}': v for k, v in slots.items() for i in (1, 2, 3)}
        expected.update({'headline-day': ['area','action'], 'headline-moon-area': ['area','pairText'], 'gentle-pace': [], 'avoid-inner': ['start','end'],
                         'headline-month-slow': ['month','mainReading','date','nextReading'],
                         'headline-month-slow-change': ['month','mainReading','date','mover','nextReading'],
                         'headline-month-span': ['month','mainReading'],
                         **{key: ['when','mover','target','pairText'] for key in
                            ['headline-contact','headline-contact-tension','headline-contact-harmonious']},
                         'lunation-personal': ['date','target'], 'lunation-personal-full': ['date','target'],
                         'pair-fallback': ['mover','target'], 'go-gently-day-4': ['day'],
                         'best-days-4': ['area','day1','day2'],
                         'best-day-area': ['day','area'], 'easiest-week-day': ['day','area']})
        expected.update({
            'home-anchor-headline': ['mover', 'target', 'area'],
            'home-area-why': ['movers', 'area'],
            'home-chapter-contact': ['mover', 'target', 'area'],
            'home-natal-contact': ['mover', 'target', 'area'],
            'home-best-focus': ['area'],
            'home-anchor-headline-plain': ['area'],
            'home-area-why-plain': ['area'],
            'home-area-row-why-plain': ['area'],
            'home-current-period-plain': [],
            'home-longer-period-plain': [],
            **{f'home-star-{direction}': ['ruler', 'reflection']
               for direction in ('support', 'neutral', 'caution')},
            **{f'home-star-{direction}-plain': ['reflection']
               for direction in ('support', 'neutral', 'caution')},
        })
        self.assertEqual(set(messages), set(expected))
        for locale in ('en', 'kn', 'hi'):
            self.assertEqual(len({m[locale] for m in messages.values()}), len(messages))
        bindings = self.docs['admin/catalog.json']['public_keys']
        for key, translations in messages.items():
            self.assertEqual(set(translations), {'en', 'kn', 'hi'})
            entry = self.docs['public/catalog.json']['entries'][bindings[f'{path}#messages/{key}']]
            self.assertEqual(set(entry), {'user_text'})
            for locale in self.manifest['locales']['required'] + self.manifest['locales']['planned']:
                text = self.docs[f'public/locales/{locale}.json']['messages'][entry['user_text']]
                self.assertEqual(text, translations.get(locale, translations['en']))
                self.assertCountEqual(re.findall(r'\{(\w+)\}', text), expected[key])

    def test_v3_period_labels_and_daily_copy(self):
        catalog = self.docs['admin/catalog.json']['public_keys']
        entries = self.docs['public/catalog.json']['entries']
        composer = 'modules/home/composer.yaml'
        western = 'western/profile.yaml'
        daily = 'modules/home/copy.yaml'
        forms = self.source[composer]['planet-forms']
        self.assertEqual(set(forms), set('sun moon mercury mars venus jupiter saturn asc mc'.split()))
        samples = []
        for planet, cases in forms.items():
            self.assertEqual(set(cases), {'nominative', 'genitive'})
            samples.extend((f'{composer}#planet-forms/{planet}/{case}', 'label', text)
                           for case, text in cases.items())
        tips = self.source[western]['point_tooltips']
        self.assertEqual(set(tips), {'asc', 'mc'})
        samples.extend((f'{western}#point_tooltips/{point}', 'label', text) for point, text in tips.items())
        for key in ['over-natal-graha-named', *(f'chandrashtama-relieved-{i}' for i in range(1,4))]:
            text = self.source[daily]['messages'][key]
            for value in text.values():
                self.assertCountEqual(re.findall(r'\{(\w+)\}', value),
                                      ['planet','area'] if key == 'over-natal-graha-named' else [])
            samples.append((f'{daily}#messages/{key}', 'user_text', text))
        for name, field, text in samples:
            message = entries[catalog[name]][field]
            for locale in ('en', 'kn', 'hi'):
                self.assertEqual(self.docs[f'public/locales/{locale}.json']['messages'][message], text[locale])

    def test_confidence_copy_is_the_only_public_confidence_resource(self):
        path = 'shared/confidence/copy.yaml'
        admin = self.docs['admin/catalog.json']
        bindings = {k:v for k,v in admin['public_keys'].items() if k.startswith('shared/confidence/')}
        messages = self.source[path]['messages']
        self.assertEqual(set(bindings), {f'{path}#messages/{key}' for key in messages})
        for key, translations in messages.items():
            entry = self.docs['public/catalog.json']['entries'][bindings[f'{path}#messages/{key}']]
            self.assertEqual(set(entry), {'user_text'})
            for loc in self.manifest['locales']['required'] + self.manifest['locales']['planned']:
                text = self.docs[f'public/locales/{loc}.json']['messages'][entry['user_text']]
                self.assertEqual(text, translations.get(loc, translations['en']))
                self.assertNotRegex(text, r'\d')

    def test_squash_check_allows_only_the_provenance_pair(self):
        with TemporaryDirectory() as tmp:
            dest = Path(tmp)
            original = 'a'*40
            expected = {'manifest.json':encoded(self.manifest), 'public.json':b'{}'}
            manifest = dict(self.manifest, commit=original, version='1.'+original[:12])
            def write_manifest(value):
                (dest/'manifest.json').write_bytes(encoded(value))
            write_manifest(manifest)
            payload = dest/'public.json'
            payload.write_bytes(expected['public.json'])
            publish(expected,dest,True)
            for mutation in ({'conventions':{}}, {'files':{}}, {'version':'stale'}, {'commit':'xyz'}):
                write_manifest(dict(manifest, **mutation))
                with self.assertRaises(ValueError):
                    publish(expected,dest,True)
            write_manifest(manifest)
            payload.write_bytes(b'{ }')
            with self.assertRaises(ValueError):
                publish(expected,dest,True)
            payload.unlink()
            with self.assertRaises(ValueError):
                publish(expected,dest,True)
            payload.write_bytes(expected['public.json'])
            (dest/'stale.json').write_bytes(b'{}')
            with self.assertRaises(ValueError):
                publish(expected,dest,True)

    def test_strength_words_have_only_localized_labels(self):
        path = 'vedic/strength/user-words.yaml'
        for band, row in self.source[path]['labels'].items():
            name = f'{path}#labels/{band}'
            public = self.docs['public/catalog.json']['entries'][token('p',name)]
            self.assertEqual(set(public), {'label'})
            self.assertIn(row['tone'], ['Supportive','Steady','Take care'])
            for locale in ('en','kn','hi'):
                word = self.docs[f'public/locales/{locale}.json']['messages'][public['label']]
                self.assertEqual(word,row[locale])
                self.assertNotRegex(word, r'\d|%|weak|rank')
    def test_new_reflections_only_expose_public_copy(self):
        ids = [key for key in self.rules if 'karmic-debt-' in key or key.endswith('ruler-compatibility')]
        self.assertEqual(len(ids),7)
        for key in ids:
            rendered=self.docs['public/numerology.json']['readings'][self.rows[key]['public_key']]
            self.assertEqual(set(rendered),{'user_text','tone','remedy'})
            for locale in ('en','kn','hi'):
                text=self.docs[f'public/locales/{locale}.json']['messages'][rendered['user_text']]
                self.assertNotRegex(text,r'\d|%|must pay|house [0-9]')
    def test_public_copy_gate(self):
        from public_copy import LOCALES, TAROT_FIELD, check_text, check_public_file
        for loc in LOCALES:
            with self.subTest(locale=loc), self.assertRaisesRegex(ValueError, 'weak'):
                check_public_file(f'public/locales/{loc}.json',
                                  {'locale': loc, 'messages': {'planted': 'weakly placed'}})
        for phrase in ('curse', 'doomed', 'danger', 'bad luck', '31 of 36', '31 points',
                       '७०%', 'Raman: 28 bindus', 'ninth house', 'भाव ९', '೯ನೇ ಭಾವ',
                       'மரணம்', 'దురదృష్టం', 'അപകടം', 'mala suerte', 'malédiction',
                       'not compatible', 'lucky', 'gemstone', 'crystal', 'sapphire', 'रत्न', 'ರತ್ನ', 'paid puja',
                       'lifespan', 'longevity', 'die', 'widow', 'आयु', 'ಆಯುಷ್ಯ', 'मृत', 'risk', 'जोखिम',
                       'ಅಪಾಯ', 'immediately', 'disaster', 'terrible', 'seventh lord', 'lord of the 7th',
                       'सातवाँ घर', 'ಏಳನೇ ಮನೆ', '8 out of 10', 'Death', 'Transformation (Death card)', '', None):
            with self.subTest(phrase=phrase), self.assertRaises(ValueError):
                check_text(phrase, 'probe', 'en')
        for phrase in ('household', 'compare the two house placements', '36 days', 'स्मरण', 'ಸ್ಮರಣೆ'):
            check_text(phrase, 'probe', 'en')
        check_text('Transformation (Death card)', TAROT_FIELD, 'en')
        with self.assertRaises(ValueError):
            check_text('Death', TAROT_FIELD, 'en')

    def test_glossary_visibility_and_fallback(self):
        prefix = 'glossary/entries/'
        bindings = self.docs['admin/catalog.json']['public_keys']
        hidden = prefix + 'maraka.yaml'
        self.assertIn(hidden, self.docs['admin/catalog.json']['resources'])
        self.assertNotIn(hidden, bindings)
        catalog = self.docs['public/catalog.json']['entries']
        self.assertNotIn(token('p', hidden), catalog)
        for loc in self.manifest['locales']['required'] + self.manifest['locales']['planned']:
            messages = self.docs[f'public/locales/{loc}.json']['messages']
            for field in ('term', 'meaning'):
                self.assertNotIn(token('m', hidden + '/' + field), messages)
            for slug in ('death-tarot', 'shrapit', 'guru-chandal', 'pitru-dosha', 'grahan'):
                path = prefix + slug + '.yaml'
                labels = self.source[path]['public_label']
                self.assertEqual(messages[catalog[bindings[path]]['term']], labels.get(loc, labels['en']))

    def test_personal_calendar_projection(self):
        admin=self.docs['admin/catalog.json']
        for hidden in ('ayu','mrita-age-state','sade-sati','ashtama-shani','kantaka-shani'):
            path=f'glossary/entries/{hidden}.yaml'
            self.assertIn(path,admin['resources'])
            self.assertNotIn(path,admin['public_keys'])
            for field in ('term','meaning'):
                for locale in self.manifest['locales']['required']+self.manifest['locales']['planned']:
                    self.assertNotIn(token('m',path+'/'+field),self.docs[f'public/locales/{locale}.json']['messages'])
        for path in ('life-areas/conflict-ladder.yaml','life-areas/pipeline.yaml',
                     'modules/home/day.yaml','modules/home/week.yaml','modules/home/month.yaml'):
            self.assertIn(path,admin['resources'])
            self.assertNotIn(path,admin['public_keys'])
        path='modules/home/copy.yaml'
        for key,words in self.source[path]['messages'].items():
            entry=self.docs['public/catalog.json']['entries'][admin['public_keys'][f'{path}#messages/{key}']]
            self.assertEqual(set(entry),{'user_text'})
            for locale in self.manifest['locales']['required']+self.manifest['locales']['planned']:
                self.assertEqual(self.docs[f'public/locales/{locale}.json']['messages'][entry['user_text']],
                                 words.get(locale,words['en']))

    def test_practice_labels(self):
        key = token('m', 'shared/traditional-practices/options.yaml#label')
        def inspect(value):
            if isinstance(value, dict):
                if 'optional' in value:
                    self.assertEqual((value['optional'], value['cost'], value['label']), (True, 'free', key))
                for child in value.values():
                    inspect(child)
        for path, doc in self.docs.items():
            if path.startswith('public/'):
                inspect(doc)

    def test_synthesis_metadata_stays_internal(self):
        internal = self.docs['admin/vedic.json']['resources']
        self.assertEqual(internal['vedic/strength/grade.yaml']['bands'], {'Strong':3,'Moderate':1})
        self.assertIn('cells', internal['vedic/lordships/functional.yaml'])
        for key,row in self.rows.items():
            self.assertEqual(row['rule']['evidence'], self.rules[key]['evidence'], key)
        for path in ('vedic/strength/grade.yaml','vedic/lordships/functional.yaml',
                     'shared/explain/tone-contribution.yaml'):
            self.assertNotIn(token('p',path), self.docs['public/catalog.json']['entries'])

    def test_manifest_integrity_and_schemas(self):
        inventory = self.manifest['files']
        self.assertEqual(set(self.files),set(inventory)|{'manifest.json'})
        for name,doc in self.docs.items():
            schema = HERE/'schema'/(schema_name(name)+'.json')
            if name in inventory:
                record = inventory[name]
                self.assertEqual(schema,HERE/record['schema'])
                self.assertEqual(len(self.files[name]),record['bytes'])
                self.assertEqual(hashlib.sha256(self.files[name]).hexdigest(),record['sha256'])
            Draft202012Validator(json.loads(schema.read_text())).validate(doc)

    def test_aliases_preserve_source_coverage_and_evaluation(self):
        pairs = [(alias,key) for key,row in self.rows.items() for alias in row['aliases']]
        self.assertEqual(len(pairs),len(self.aliases))
        self.assertEqual(dict(pairs),self.aliases)
        self.assertEqual(set(self.rows),self.rules.keys()-self.aliases.keys())
        for key,row in self.rows.items():
            self.assertEqual(row['rule']['conditions'],self.rules[key]['conditions'])
            self.assertEqual(row['copy_owner'],self.copies.get(key,key))
        self.assertEqual(self.manifest['counts']['canonical_rules'],len(self.rows))
        self.assertEqual(self.manifest['counts']['source_rules'],len(self.rules))

    def test_every_rule_and_route(self):
        for name,keys in self.routes.items():
            self.assertEqual(keys,sorted(set(keys)),name)
            self.assertTrue(set(keys)<=self.rows.keys(),name)
        routes = [set(keys) for name,keys in self.routes.items()
                  if name not in ('screen/reports','screen/admin-tester','screen/home','screen/life-areas','screen/ask')]
        self.assertEqual(set.union(*routes),{k for k,r in self.rules.items() if k not in self.aliases and self.rows[k]['public_key'] is not None})
        for key,rule in self.rules.items():
            canonical = self.aliases.get(key,key)
            if self.rows[canonical]['public_key'] is None: continue
            if rule['system'] in ('vedic','jaimini','western','kp','numerology','lal-kitab'):
                for area in rule['life_areas']:
                    self.assertIn(canonical,self.routes['area/'+area])
        for name in self.source['life-areas/catalog.yaml']['areas']:
            self.assertTrue(self.routes['area/'+name])
        for tool in self.source['life-areas/catalog.yaml']['checker_ids']:
            reasons = self.source[f'checkers/{tool}/recipe.yaml']['explain_rules']
            for reason in reasons:
                key = reason['rule_id']
                self.assertIn(self.aliases.get(key,key),self.routes['tool/'+tool])
        for screen in ('today','matching','palmistry','tarot','vastu'):
            self.assertTrue(self.routes['screen/'+screen])
        for system in ('tarot','palmistry','vastu'):
            expected = {k for k,r in self.rows.items() if r['rule']['system']==system}
            self.assertEqual(expected,set(self.routes['screen/'+system]))

    def test_public_boundary_and_locales(self):
        blocked = {'tier','rectified','withheld','assessment_radius_seconds','evidence','direction','weight_class','time_scope','area_strength','maraka','polarity','grade','total','terms','lord_total','rule','rules','aliases','copy_owner','fact','conditions','points','score','sources','approval',
                   'native_review','strength_notes','exceptions','traditions_differ','confidence','admin','reason'}
        def inspect(obj):
            if isinstance(obj,dict):
                self.assertFalse(blocked.intersection(obj))
                for child in obj.values():
                    inspect(child)
            elif isinstance(obj,list):
                for child in obj:
                    inspect(child)
        for name,doc in self.docs.items():
            if name.startswith('public/'):
                inspect(doc)
        settings = self.manifest['locales']
        for loc in settings['required']+settings['planned']:
            bundle = self.docs[f'public/locales/{loc}.json']['messages']
            for key,row in self.rows.items():
                src = self.rules[key]
                if src.get('visibility')=='admin-only' or (src.get('feature_gate') and not self.manifest['conventions'][src['feature_gate']]['enabled']):
                    self.assertIsNone(row['public_key'])
                    self.assertNotIn(token('p',key),self.docs['public/'+src['system']+'.json']['readings'])
                    self.assertNotIn(token('m',key),bundle)
                    continue
                pub = self.docs['public/'+src['system']+'.json']['readings'][row['public_key']]
                self.assertEqual(set(pub), {'user_text','tone','remedy'} | ({'label'} if 'public_label' in src else set()))
                self.assertEqual(bundle[pub['user_text']],src['user_text'].get(loc) or src['user_text']['en'])
                if src['remedy']:
                    text = src['remedy']['user_text']
                    self.assertEqual(bundle[pub['remedy']['user_text']],text.get(loc) or text['en'])
        msgs = Messages(settings)
        primary = msgs.add('test/partial',{'en':'one','kn':'ಒಂದು','hi':'एक','es':'uno'})
        secondary = msgs.add('test/secondary',{'en':'two','kn':'ಎರಡು','hi':'दो'})
        self.assertEqual(msgs.bundles['es'][primary],'uno')
        self.assertEqual(msgs.bundles['es'][secondary],'two')
        self.assertEqual(msgs.bundles['ta'][primary],'one')

    def test_schema_rejects_public_evidence(self):
        schema = json.loads((HERE/'schema/public-system.json').read_text())
        sample = {'system':'vedic','readings':{token('p','probe'):{
            'user_text':token('m','probe'),'tone':'Steady','remedy':None,'sources':[]}}}
        self.assertFalse(Draft202012Validator(schema).is_valid(sample))


if __name__=='__main__':
    unittest.main()
