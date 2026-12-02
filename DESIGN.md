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

## Personal Panchang v1.1

`/planning/panchang` uses a frozen local sample and the shared signed-in chrome, with Planning selected in the bottom navigation. Its Tithi sheet displays the approved sample details. Actions without designs show Coming soon. The exported `PlanningSegment` is available for Planner to adopt when it lands. Kannada and Hindi `pan*` entries are drafts pending native review.

## S05 Ask

The approved Ask v3 empty state and v3.1 chat use a local synthetic thread. The
partial answer is a static frame. The additional controls open the shared Coming
soon sheet. The Ask strings in Kannada and Hindi are drafts pending native review.

## Me v1

`/more/me` follows the approved Me phone design with a frozen Asha sample. Profile switching, reminders and answer-improvement consent use local state. Ravi and Meera keep the profile layout with Coming soon in the reading areas. Account and saved-item actions open Coming soon. Language uses the existing preference flow and theme uses the shared provider. The new Kannada and Hindi `me*` entries are drafts pending native review.

## Compatibility v1

`/more/compatibility` uses the approved Asha and Ravi samples, qualitative bands, and the Gana sheet. The More card opens the route. Other check details and follow-on actions show Coming soon. The route uses the shared locale resolver and makes no compatibility or prediction requests. The new Kannada and Hindi `compat*` entries are drafts pending native review.

## More hub v1

`/more` follows the approved phone design using only the local Asha sample. Unavailable features open a Coming soon sheet, and Technical details stays locked. Language and Appearance remain between Other systems and Support while the Me screen is in development. The existing locale preference update is the sole consumer request. The new Kannada and Hindi `more*` entries are drafts pending native review.

## Planner v1.1

The Planning tab uses the December 2026 Bengaluru design fixture for Asha. Its month grid, purchase windows and 14 December sheet share the frozen v1.1 times. Other profiles keep the section frames. Month navigation, other activity results, calendar and reminder actions, and Ask follow-ups are previews with a coming-soon state. New Kannada and Hindi `planner*` strings are drafts pending native review.

## Sign-in and Family (test)

The two-step sign-in and Family form follow the cream review layouts using the shell’s plum, gold, and surface tokens in light and dark. The fixture selector and in-app code are available in the test environment. Family uses live profiles and the existing gazetteer, with empty birth fields and a separate consent checkbox. Edit, Invite, and Remove open Coming soon.
