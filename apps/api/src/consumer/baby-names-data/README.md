# Baby names v1

The JSON combines names from the repository's checked lexicon with a manually
curated supplement. For the lexicon entries, spellings and English glosses
retain the original dictionary source. Gender usage was cross-referenced with
the first-name lists in `random-indian-name@1.0.0`. The supplement includes
established given names from several Indian naming traditions. Omitted origins
indicate that no origin label was assigned.

Sounds are explicit tokens from `kb/vedic/padas/namakshar.yaml`. Where a
shorter token and a longer token share a Roman prefix, the lexicon import
selects the longer token. The same Roman token can appear in multiple padas.
Some tokens have sparse coverage, and a Roman spelling cannot capture all
regional pronunciation differences.

## Version 2

V2 retains the v1 entries and adds curated names from more Indian naming
traditions, including Telugu forms and Tibetan names used in Himalayan
communities. V1 remains available for rollback. Origin labels describe the
name form.
The active version is selected by the loader in this directory.

## Version 3

V3 retains earlier entries and adds curated given names, including Telugu
forms across several common starting sounds. The original sound tokens stay
explicit. For sparse openings, the page can point parents to other traditional
pada sounds from the same star.

## Version 4

V4 extends V3 with sourced names, prioritizing sparse sound groups. Source
fields identify dictionaries for lexical or compound meanings. The selected
catalog remains a list of attested given-name forms. The Vedic sound report
uses explicit tokens and marks ambiguous Roman initials as sound-alike even
when the catalog includes a script form for that Latin spelling.
