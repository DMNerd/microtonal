# @tonaljs/german-notation

> Convert note names between scientific and German (also Czech) notation

```js
import { GermanNotation } from "tonal";

GermanNotation.toGerman("B4"); // => "H4"
GermanNotation.fromGerman("Fis"); // => "F#"
```

German and Czech write B as `H` and Bb as `B`, sharps as `-is` and flats as `-es` (`As` and `Es` drop the `e`). `B` is a different note in each notation, so `Note.get` doesn't read German names: convert them first.

## API

### `GermanNotation.toGerman`

`toGerman(note: string) => string`

```js
GermanNotation.toGerman("Bb4"); // => "B4"
["C#", "Eb", "Abb", "Bbb"].map(GermanNotation.toGerman); // => ["Cis", "Es", "Ases", "Heses"]
GermanNotation.toGerman("x"); // => ""
```

### `GermanNotation.fromGerman`

`fromGerman(note: string) => string`

It reads upper and lower case, and gives `""` for anything that isn't a German name, English accidentals included:

```js
["H", "b", "Cis", "es4"].map(GermanNotation.fromGerman); // => ["B", "Bb", "C#", "Eb4"]
GermanNotation.fromGerman("Bb"); // => ""
```

### `GermanNotation.tokenize`

`tokenize(note: string) => [string, string, string, string]`

Split a German name into its letter, accidentals, ups or downs (as arrows) and octave:

```js
GermanNotation.tokenize("Cisih4"); // => ["C", "is", "↑", "4"]
GermanNotation.tokenize("x"); // => ["", "", "", ""]
```

## Ups and downs

An up is written `-ih` and a down `-eh`, after the accidentals and once for each arrow. These are the endings [LilyPond](https://lilypond.org/doc/v2.24/Documentation/notation/writing-pitches#note-names-in-other-languages) uses for quarter tones in its German names. There they are always a quarter tone; here they are one step of the EDO, so both agree in 24-EDO. Arrows (also `^` and `v` before the note) and LilyPond's shorter `Ah`, `Eh` and `Asah` are read too:

```js
["↑C#", "↓Db", "↑↑C"].map(GermanNotation.toGerman); // => ["Cisih", "Deseh", "Cihih"]
["Hih", "↑Cis", "Eh"].map(GermanNotation.fromGerman); // => ["↑B", "↑C#", "↓E"]
```
