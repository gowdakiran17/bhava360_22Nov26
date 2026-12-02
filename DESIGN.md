# Bhava360 visual system

The consumer shell and shared components use the approved Home v8 plum palette and Home v10 icon language. The phone layout centres a 390 px column with 16 px gutters. A warm, illustrated hero leads into softly outlined cards. Light and dark surfaces share the same geometry.

`packages/ui/src/tokens.css` owns the palette, semantic aliases, hero backgrounds, shadows, spacing, corners and type scale. Shared components consume these variables. Fraunces carries Latin headings and dates. Noto Sans carries body copy, with Noto Sans Kannada and Devanagari for their scripts. Indic headings use bold text with natural spacing.

The development gallery demonstrates the primitives in all three languages. Controls use native buttons, radios and modal dialogs. Tone always has a distinct icon and a localized word. The staff origin retains its separate English shell.

The signed-out shell uses the shared hero, brand app bar, illustrated section placeholders and fixed tab links. Home follows the seven-section v10 order. More owns language and appearance. Offline navigation offers a localized reconnect message.
