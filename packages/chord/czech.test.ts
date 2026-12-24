import { describe, expect, test } from "vitest";
import * as Chord from "./index";

// microtonal fork: chord symbols as written in Czech songbooks
describe("Czech chord symbols", () => {
  const notes = (name: string) => Chord.get(name).notes.join(" ");
  const same = (pairs: string) => {
    for (const pair of pairs.split(", ")) {
      const [czech, chart] = pair.split(" = ");
      const expected = Chord.get(chart);
      expect([chart, expected.empty]).toEqual([chart, false]);
      expect([czech, Chord.get(czech).intervals]).toEqual([
        czech,
        expected.intervals,
      ]);
    }
  };

  // https://cs.wikipedia.org/wiki/Akordová_značka
  test("examples of Czech Wikipedia", () => {
    expect(notes("C11+")).toBe("C E G Bb D F#");
    expect(notes("Ami9-/5-")).toBe("A C Eb G Bb");
    expect(notes("Cmi7/5-")).toBe("C Eb Gb Bb");
    expect(notes("Bmi5-")).toBe("B D F");
    expect(notes("G4sus")).toBe("G C D");
    expect(notes("G2sus")).toBe("G A D");
    expect(notes("A7maj")).toBe("A C# E G#");
    expect(notes("A13-/11+")).toBe("A C# E G B D# F");
    same("C5+ = Caug, C5# = Caug, C+5 = Caug");
  });

  // http://skytarou.cz/akordy-stupnice.php?strana=akordy
  test("examples of skytarou.cz", () => {
    same("C7/sus4 = C7sus4, C9- = C7b9, Cmi/maj7 = CmMaj7, Cmi7/5+ = Cm7(#5)");
    same("Cmi9/maj7 = CmMaj9, Cmi/add9 = Cmadd9");
  });

  test("a sign after the number", () => {
    same("C5- = CMb5, C5b = CMb5, Cmi5- = Cdim, Cmi5b = Cdim, Cm5- = Cdim");
    same("C(5+) = Caug, Cmi(5-) = Cdim, C13- = C9(b13), Cmi9- = Cm7b9");
    same("C7−5 = C7b5, C5– = CMb5");
  });

  test("slashes", () => {
    same("C7/5- = C7b5, C7/5+ = C7#5, C7/9- = C7b9, C7/9+ = C7#9");
    same("C7/9 = C9, C7/6 = C7add6, C7/13 = C7(13), C7/11+ = C7#11");
    same("C7/5-/9- = C7(b5,b9), C7/9-/5- = C7(b5,b9), Cmi7/5b = Cm7b5");
    same("C7/4sus = C7sus4, C9/4sus = C9sus4, C9-/4sus = C7sus4(b9)");
    same("Cmaj9/7 = Cmaj9, Cmaj7/5+ = Cmaj7#5, C7maj/9 = Cmaj9");
    same("Cmi7maj = CmMaj7, Cmi6/9 = Cm69, C5+/9- = C7(#5,b9)");
  });

  test("with a bass note", () => {
    expect(Chord.tokenize("C7/5-/G")).toEqual(["C", "7/5-", "G"]);
    expect(notes("Cmi7/5-/Gb")).toBe("Gb Bb C Eb");
    expect(notes("C4sus/G")).toBe("G C F");
    expect(notes("C6/9/E")).toBe(notes("C69/E"));
    expect(Chord.tokenize("C/E/G")).toEqual(["C", "", "E"]);
  });

  test("symbols are written as Tonal writes them", () => {
    const symbols = "C7/9- C4sus C7maj Cmi7/5- C5+ Cmi7/5-/9-".split(" ");
    expect(symbols.map((s) => Chord.get(s).symbol)).toEqual([
      "C7b9",
      "Csus4",
      "Cmaj7",
      "Cm7b5",
      "Caug",
      "Cm7(b5,b9)",
    ]);
    for (const s of symbols) {
      const chord = Chord.get(s);
      expect(Chord.get(chord.symbol).notes).toEqual(chord.notes);
    }
  });

  test("symbols Tonal reads keep its meaning", () => {
    same("C9+ = C9#5, C7+ = C7#5, C6/9 = C69, C- = Cm");
    expect(notes("Cdim")).toBe("C Eb Gb");
    expect(notes("C9+,13")).toBe("C E G# Bb D A");
    expect(notes("C-11,9")).toBe("C Eb G D F");
    expect(notes("C-6,7")).toBe("C Eb G A Bb");
    expect(notes("C9bb5")).toBe("C E Gbb Bb D");
    expect(notes("C13bb9")).toBe("C E G Bb Dbb F A");
  });

  test("ups and downs in the root", () => {
    expect(notes("↑C7/9-")).toBe("↑C ↑E ↑G ↑Bb ↑Db");
  });

  test("anything else is not a chord", () => {
    const invalid =
      "C7- C/5 C/9- C7/ C7//9 C7/8 C7/5 C7/x C7/4 C4sus2sus C13-/11- C7maj7 C(/) C7(/)9";
    for (const s of invalid.split(" "))
      expect([s, Chord.get(s).empty]).toEqual([s, true]);
  });
});
