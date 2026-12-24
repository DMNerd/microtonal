import { describe, expect, test } from "vitest";
import { edoNames } from "@tonaljs/note";
import { note } from "@tonaljs/pitch-note";
import * as GermanNotation from "./index";

const { fromGerman, toGerman, tokenize } = GermanNotation;
const $ = (str: string) => str.split(" ");

const SCIENTIFIC = $(
  "C D E F G A B C# E# A# B# F## Db Eb Gb Ab Bb Cb Fb Dbb Ebb Abb Bbb Ebbb",
);
const GERMAN = $(
  "C D E F G A H Cis Eis Ais His Fisis Des Es Ges As B Ces Fes Deses Eses Ases Heses Eseses",
);

describe("@tonaljs/german-notation", () => {
  test("toGerman", () => {
    expect(SCIENTIFIC.map(toGerman)).toEqual(GERMAN);
    expect($("B4 Bb3 C-1 Eb0").map(toGerman)).toEqual($("H4 B3 C-1 Es0"));
    expect(toGerman("Cx")).toBe("Cisis");
  });

  test("fromGerman", () => {
    expect(GERMAN.map(fromGerman)).toEqual(SCIENTIFIC);
    expect($("H4 B3 C-1 Es0").map(fromGerman)).toEqual($("B4 Bb3 C-1 Eb0"));
  });

  test("reads any case and the other double flat of A", () => {
    expect($("h b FIS es Asas Aes Ees").map(fromGerman)).toEqual(
      $("B Bb F# Eb Abb Ab Eb"),
    );
  });

  test("ups and downs", () => {
    const ups = $("↑C ↓C ↑↑C ↓↓Eb ↑C# ↓Db ↓E ↓Eb ↑B ↓Bb ↑↑Bb4");
    const german = $(
      "Cih Ceh Cihih Eseheh Cisih Deseh Eeh Eseh Hih Beh Bihih4",
    );
    expect(ups.map(toGerman)).toEqual(german);
    expect(german.map(fromGerman)).toEqual(ups);
    expect($("↑Cis Cis↑ ↓H4 ↑Cih").map(fromGerman)).toEqual(
      $("↑C# ↑C# ↓B4 ↑↑C"),
    );
  });

  test("reads ASCII arrows before the note, as Note.get does", () => {
    expect($("^Cis vH ^^es4 vVB ^Cih").map(fromGerman)).toEqual(
      $("↑C# ↓B ↑↑Eb4 ↓↓Bb ↑↑C"),
    );
    expect($("Cis^ Hv").map(fromGerman)).toEqual(["", ""]);
    expect(toGerman("^C#")).toBe("Cisih");
  });

  test("reads LilyPond's other names of A and E", () => {
    expect($("Ah Eh Asah Heseh").map(fromGerman)).toEqual($("↓A ↓E ↓Ab ↓Bb"));
  });

  test("tokenize", () => {
    expect(tokenize("Cisih4")).toEqual(["C", "is", "↑", "4"]);
    expect(tokenize("as")).toEqual(["A", "s", "", ""]);
    expect(tokenize("B")).toEqual(["B", "", "", ""]);
    expect(tokenize("x")).toEqual(["", "", "", ""]);
  });

  test("names that aren't German are not valid", () => {
    const invalid = $(
      "C# Bb Bis Bes Cs Hs Cises Esas Cihh I Cihe Hm7 Ch Aah Esah Aish",
    );
    expect(invalid.map(fromGerman)).toEqual(invalid.map(() => ""));
    expect($("H Cis x").map(toGerman)).toEqual(["", "", ""]);
    expect(fromGerman("")).toBe("");
    expect(fromGerman(null as unknown as string)).toBe("");
    expect(toGerman(null as unknown as string)).toBe("");
  });

  test("every note name of every EDO converts back", () => {
    for (let edo = 5; edo <= 72; edo++) {
      for (const accidental of ["sharp", "flat"] as const) {
        const names = edoNames(edo, accidental);
        expect(names.map(toGerman).map(fromGerman)).toEqual(names);
      }
    }
    for (const letter of "CDEFGAB")
      for (const acc of ["", "#", "##", "###", "b", "bb", "bbb"])
        for (const ups of ["", "↑", "↑↑", "↓", "↓↓"])
          for (const oct of ["", "-1", "4"]) {
            const { name } = note(ups + letter + acc + oct);
            expect(fromGerman(toGerman(name))).toBe(name);
          }
  });
});
