import { altToAcc, arrowsToUps, note, upsToArrows } from "@tonaljs/pitch-note";

const REGEX =
  /^([\^V↑↓]*)([A-H])((?:IS)+|S(?:[AE]S)*|(?:ES)+|)((?:IH)+|(?:EH)+|A?H|)([↑↓]*)(-?\d+|)$/;

type GermanTokens = [string, string, string, string];

const count = (str: string, char: string) => str.split(char).length - 1;

/**
 * Split a German note name into `[letter, accidentals, ups, octave]`, with the
 * ups and downs as arrows. Anything that is not a German note name gives
 * `["", "", "", ""]`.
 *
 * @example
 * GermanNotation.tokenize("Cisih4") // => ["C", "is", "↑", "4"]
 * GermanNotation.tokenize("H") // => ["H", "", "", ""]
 * GermanNotation.tokenize("x") // => ["", "", "", ""]
 */
export function tokenize(str: string): GermanTokens {
  const m = typeof str === "string" ? REGEX.exec(str.toUpperCase()) : null;
  if (!m) return ["", "", "", ""];
  const [, before, letter, acc, micro, after, oct] = m;
  // A and E can drop the "e" of "es" and "eh" ("As", "Eh"), A can also repeat
  // its vowel ("Asas", "Asah"), and B is already flat
  const elided = acc[0] === "S" || micro === "H";
  if (
    (elided && letter !== "A" && letter !== "E") ||
    (acc.includes("AS") && letter !== "A") ||
    (micro === "H" && acc !== "") ||
    (micro === "AH" && (letter !== "A" || acc[0] !== "S")) ||
    (letter === "B" && acc !== "")
  )
    return ["", "", "", ""];
  const ups =
    arrowsToUps(before.toLowerCase() + after) +
    (micro[0] === "I" ? 1 : -1) * Math.ceil(micro.length / 2);
  return [letter, acc.toLowerCase(), upsToArrows(ups), oct];
}

/**
 * Convert a German note name into a note in scientific notation. It returns
 * "" if not valid.
 *
 * @example
 * GermanNotation.fromGerman("H4") // => "B4"
 * GermanNotation.fromGerman("B") // => "Bb"
 * GermanNotation.fromGerman("Desih") // => "↑Db"
 */
export function fromGerman(str: string): string {
  const [letter, acc, arrows, oct] = tokenize(str);
  if (letter === "") return "";
  const alt = letter === "B" ? -1 : count(acc, "s") * (acc[0] === "i" ? 1 : -1);
  const name = letter === "H" ? "B" : letter;
  return note(arrows + name + altToAcc(alt) + oct).name;
}

/**
 * Convert a note in scientific notation into a German note name. It returns ""
 * if not valid.
 *
 * @example
 * GermanNotation.toGerman("B4") // => "H4"
 * GermanNotation.toGerman("Bb") // => "B"
 * GermanNotation.toGerman("↑C#") // => "Cisih"
 */
export function toGerman(str: string): string {
  const { empty, letter, alt, ups, oct } = note(str);
  if (empty) return "";
  const flats = "es".repeat(Math.max(0, -alt));
  const name =
    letter === "B"
      ? alt === -1
        ? "B"
        : "H" + flats
      : letter === "A" || letter === "E"
        ? letter + flats.slice(1)
        : letter + flats;
  return (
    name +
    "is".repeat(Math.max(0, alt)) +
    (ups < 0 ? "eh" : "ih").repeat(Math.abs(ups)) +
    (oct ?? "")
  );
}
