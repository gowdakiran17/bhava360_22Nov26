# Bhava360 visual system

The consumer shell and shared components use the approved Home v12 visual system with the established plum palette. The phone layout centres a 390 px column with 16 px gutters. A warm, illustrated hero leads into softly outlined cards. Light and dark surfaces share the same geometry.

`packages/ui/src/tokens.css` owns the palette, semantic aliases, hero backgrounds, shadows, spacing, corners and type scale. Shared components consume these variables. Fraunces carries Latin headings and dates. Noto Sans carries body copy, with Noto Sans Kannada and Devanagari for their scripts. Indic headings use bold text with natural spacing.

The development gallery demonstrates the primitives in all three languages. Controls use native buttons, radios and modal dialogs. Tone always has a distinct icon and a localized word. The staff origin retains its separate English shell.

Home v12.1 presents Today, Week and Month using a frozen local Asha sample until the prediction API step. Its shared profile control, hero and five-tab navigation frame the feed. Other profiles retain each section with an empty state. More owns language and appearance. Offline navigation offers a localized reconnect message.

## Shared controls and gallery

The canonical development gallery is `/design-system`. The original `/dev/gallery` shares its implementation and access policy. Profiles, form controls and notes in the gallery demonstrate component states with local state only.

Fit labels use a heart, a pause mark and a change-of-direction glyph, alongside localized words. Day tones keep their existing identities. AI notes have a gold marker. Optional traditional suggestions have a dashed edge and their own label. Shared controls use a 44 px minimum target, visible focus and reduced-motion overrides. A native modal dialog contains profile selection and restores focus on dismissal.

### Translation review

Kannada and Hindi retain the catalogue's pending native-review status. The new keys are `dsHarmonious`, `dsNeutral`, `dsDifferent`, `dsAIReading`, `dsTraditional`, `dsSwitch`, `dsFit`, `dsName`, `dsDate`, `dsFields`, `dsSaved`, `dsSave`, `dsBack`, `dsReference`, `dsGlyphs`, `dsList`, `dsEmpty` and `dsDetails`. The gallery reuses `comingSoon`, `devGalleryClose` and `today`.

Home v12.1 uses the consumer session's active profile and the same-origin
`/consumer/home` projection. The six sections share the sample design's
tokens, art, card classes and five-tab shell. Loading, signed-out, unavailable
and missing-data states retain their section headings. The frozen S01 reading
is available at `/dev/gallery/home` in test/development and in sample tests.

## Chart tab v1

`/chart` uses the signed-in shell and a local Bengaluru design fixture for Asha, born 20 January 1999. South / D1 shows the twelve fixed sign boxes. The Venus and career-house sheets expand the approved sample. Other profiles retain the section frames. North, D9 and the full timeline show a coming-soon state. The Chart tab makes no prediction requests. New Kannada and Hindi `chart*` catalogue entries are drafts pending native review.

## Me v1

`/more/me` follows the approved Me phone design with a frozen Asha sample. Profile switching, reminders and answer-improvement consent use local state. Ravi and Meera keep the profile layout with Coming soon in the reading areas. Account and saved-item actions open Coming soon. Language uses the existing preference flow and theme uses the shared provider. The new Kannada and Hindi `me*` entries are drafts pending native review.
