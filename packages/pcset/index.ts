import { compact, range, rotate } from "@tonaljs/collection";
import {
  NotFound,
  edoChroma,
  edoKey,
  edoOption,
  edoProfile,
  isEdo,
} from "@tonaljs/pitch";
import { transpose } from "@tonaljs/pitch-distance";
import {
  Interval,
  IntervalName,
  edoIntervalNames,
  interval,
} from "@tonaljs/pitch-interval";

export { edoIntervalNames };
import { Note, NoteName, note } from "@tonaljs/pitch-note";

/**
 * The properties of a pitch class set
 * @param {number} num - a number between 1 and 4095 (both included) that
 * uniquely identifies the set. It's the decimal number of the chroma.
 * @param {string} chroma - a string representation of the set: a 12-char string
 * with either "1" or "0" as characters, representing a pitch class or not
 * for the given position in the octave. For example, a "1" at index 0 means 'C',
 * a "1" at index 2 means 'D', and so on...
 * @param {string} normalized - the chroma but shifted to the first 1
 * @param {number} length - the number of notes of the pitch class set
 * @param {IntervalName[]} intervals - the intervals of the pitch class set
 * *starting from C*
 * @param {number} edo - the EDO of the set (the length of the chroma)
 */
export interface Pcset {
  readonly name: string;
  readonly empty: boolean;
  readonly setNum: number;
  readonly chroma: PcsetChroma;
  readonly normalized: PcsetChroma;
  readonly intervals: IntervalName[];
  readonly edo: number;
}

export const EmptyPcset: Pcset = {
  empty: true,
  name: "",
  setNum: 0,
  chroma: "000000000000",
  normalized: "000000000000",
  intervals: [],
  edo: 12,
};

export interface PcsetOptions {
  edo: number;
}

export type PcsetChroma = string;
export type PcsetNum = number;

// UTILITIES
const setNumToChroma = (num: number, edo = 12): string =>
  Number(num).toString(2).padStart(edo, "0");
const chromaToNumber = (chroma: string): number => parseInt(chroma, 2);
const REGEX = /^[01]+$/;
const emptyChroma = (edo: number) => "0".repeat(edo);

const edoOf = (options: unknown): number => edoOption(options) ?? 12;

/**
 * Test if a value is a pitch class set chroma: a string of `edo` characters (12 by
 * default), each "0" or "1".
 *
 * @example
 * Pcset.isChroma("101010000000"); // => true
 * Pcset.isChroma("10101"); // => false
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function isChroma(set: any, edo = 12): set is PcsetChroma {
  return typeof set === "string" && set.length === edo && REGEX.test(set);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const isPcsetNum = (set: any, edo = 12): set is PcsetNum =>
  Number.isInteger(set) && set >= 0 && set <= 2 ** edo - 1;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const isPcset = (set: any): set is Pcset =>
  set &&
  typeof set.chroma === "string" &&
  isChroma(set.chroma, set.chroma.length);

const cache: { [key in string]: Pcset } = {};

/**
 * A definition of a pitch class set. It could be:
 * - The pitch class set chroma (a 12-length string with only 1s or 0s)
 * - The pitch class set number (an integer between 1 and 4095)
 * - An array of note names
 * - An array of interval names
 */
export type Set =
  Partial<Pcset> | PcsetChroma | PcsetNum | NoteName[] | IntervalName[];

/**
 * Get a pitch class set (the notes of an octave, ignoring octave and order)
 * from a list of note names or interval names, a chroma or a set number. The
 * result has `chroma`, `setNum`, `normalized` and `intervals` (from C). It
 * returns an empty set (`{ empty: true, ... }`) for anything else, and invalid
 * items of a list are ignored.
 *
 * @example
 * Pcset.get(["c", "d", "e"]).chroma; // => "101010000000"
 * Pcset.get(["c", "d", "e"]).intervals; // => ["1P", "2M", "3M"]
 * Pcset.get("101010000000").intervals; // => ["1P", "2M", "3M"]
 * Pcset.get(2688).setNum; // => 2688
 * Pcset.get("x").empty; // => true
 * Pcset.get(["C", "E↓", "G"], { edo: 24 }).chroma; // => "100000010000001000000000"
 */
export function get(src: Set, options?: Partial<PcsetOptions>): Pcset {
  const edo = edoOf(options);
  if (!isEdo(edo)) return EmptyPcset;
  const chroma: PcsetChroma = isChroma(src, edo)
    ? src
    : isPcsetNum(src, edo)
      ? setNumToChroma(src, edo)
      : Array.isArray(src)
        ? listToChroma(src, edo)
        : isPcset(src)
          ? src.chroma
          : emptyChroma(edo);

  const key = `${edoKey(chroma.length)}:${chroma}`;
  return (cache[key] = cache[key] || chromaToPcset(chroma));
}

/**
 * @deprecated Use Pcset.get instead.
 */
export const pcset = get;

/**
 * Get the chroma of a pitch class set: a 12-character string of "0" and "1",
 * one per pitch class starting from C. It's `"000000000000"` for an invalid
 * set.
 * @function
 * @example
 * Pcset.chroma(["c", "d", "e"]); //=> "101010000000"
 */
export const chroma = (set: Set, options?: Partial<PcsetOptions>) =>
  get(set, options).chroma;

/**
 * Get the interval names of a pitch class set, measured from C and ordered
 * by pitch class. It returns `[]` for an invalid set.
 * @function
 * @example
 * Pcset.intervals(["c", "d", "e"]); // => ["1P", "2M", "3M"]
 * Pcset.intervals(["D", "F#"]); // => ["2M", "5d"]
 */
export const intervals = (set: Set, options?: Partial<PcsetOptions>) =>
  get(set, options).intervals;

/**
 * Get the number of a pitch class set: its chroma read as a binary number
 * (from 1 to 4095), or 0 for an invalid set.
 * @function
 * @example
 * Pcset.num(["c", "d", "e"]); //=> 2688
 */
export const num = (set: Set, options?: Partial<PcsetOptions>) =>
  get(set, options).setNum;

const IVLS = [
  "1P",
  "2m",
  "2M",
  "3m",
  "3M",
  "4P",
  "5d",
  "5P",
  "6m",
  "6M",
  "7m",
  "7M",
];

/**
 * Get the intervals of a pcset *starting from C*
 * @private
 * @param {Set} set - the pitch class set
 * @return {IntervalName[]} an array of interval names or an empty array
 * if not a valid pitch class set
 */
function chromaToIntervals(chroma: PcsetChroma): IntervalName[] {
  const names = chroma.length === 12 ? IVLS : edoIntervalNames(chroma.length);
  const intervals = [];
  for (let i = 0; i < chroma.length; i++) {
    // tslint:disable-next-line:curly
    if (chroma.charAt(i) === "1") intervals.push(names[i]);
  }
  return intervals;
}

/**
 * Get the note names of a pitch class set, spelled as intervals from C. It
 * returns `[]` for an invalid set. To spell them from another tonic, use
 * `Scale.get` or `Chord.get`.
 *
 * @example
 * Pcset.notes(["c", "d", "e"]); // => ["C", "D", "E"]
 * Pcset.notes(["D", "F#"]); // => ["D", "Gb"]
 */
export function notes(set: Set): NoteName[] {
  const pcs = get(set);
  return pcs.intervals.map((ivl) => transpose("C", ivl, pcs.edo));
}

/**
 * Get all the possible pitch class sets that contain C, as chromas: the 2048
 * chromas from `"100000000000"` to `"111111111111"`. To have them on another
 * note you have to rotate them.
 *
 * @see http://allthescales.org/
 * @return {Array<PcsetChroma>} an array of chromas
 * @example
 * Pcset.chromas().length; // => 2048
 * Pcset.chromas().slice(0, 2); // => ["100000000000", "100000000001"]
 */
export function chromas(): PcsetChroma[] {
  return range(2048, 4095).map((num) => setNumToChroma(num));
}

/**
 * Get the rotations of the chroma of a pitch class set, each one a chroma
 * having one of its notes as C. By default the rotations that start with "0"
 * (not a note of the set) are left out, so there is one per note of the set.
 *
 * This is used, for example, to get all the modes of a scale.
 *
 * @param {Array|string} set - the list of notes or chroma of the set
 * @param {boolean} normalize - (Optional, true by default) remove all
 * the rotations that starts with "0"
 * @return {Array<string>} an array with all the modes of the chroma
 *
 * @example
 * Pcset.modes(["C", "D", "E"]); // => ["101010000000", "101000000010", "100000001010"]
 * Pcset.modes(["C", "D", "E"]).map(Pcset.intervals); // => [["1P", "2M", "3M"], ["1P", "2M", "7m"], ["1P", "6m", "7m"]]
 * Pcset.modes(["C", "D", "E"], false).length; // => 12
 */
export function modes(
  set: Set,
  normalize = true,
  options?: Partial<PcsetOptions>,
): PcsetChroma[] {
  const pcs = get(set, options);

  const binary = pcs.chroma.split("");
  return compact(
    binary.map((_, i) => {
      const r = rotate(i, binary);
      return normalize && r[0] === "0" ? null : r.join("");
    }),
  );
}

/**
 * Test if two pitch class sets have the same pitch classes, whatever their
 * octaves and order.
 *
 * @param {Array|string} set1 - one of the pitch class sets
 * @param {Array|string} set2 - the other pitch class set
 * @return {boolean} true if they are equal
 * @example
 * Pcset.isEqual(["c2", "d3"], ["c5", "d2"]); // => true
 * Pcset.isEqual(["C", "E"], ["C", "D"]); // => false
 */
export function isEqual(s1: Set, s2: Set, options?: Partial<PcsetOptions>) {
  return get(s1, options).chroma === get(s2, options).chroma;
}

/**
 * Get a function that tests if a collection of notes is a proper subset of a
 * given set (all its pitch classes are in the set, and the set has more). The
 * same set is not a subset of itself.
 *
 * @param {PcsetChroma|NoteName[]} set - the superset to test against (chroma or
 * list of notes)
 * @return{function(PcsetChroma|NoteNames[]): boolean} a function accepting a set
 * to test (chroma or list of notes)
 * @example
 * Pcset.isSubsetOf(["C", "E", "G"])(["e6", "c4"]); // => true
 * Pcset.isSubsetOf(["C", "E", "G"])(["e6", "c4", "d3"]); // => false
 * Pcset.isSubsetOf(["C", "E", "G"])(["C", "E", "G"]); // => false
 */
export function isSubsetOf(set: Set) {
  const s = get(set);

  return (notes: Set | Pcset): boolean => {
    const o = get(notes, { edo: s.edo });
    return (
      s.setNum !== 0 && s.chroma !== o.chroma && includesAll(s.chroma, o.chroma)
    );
  };
}

/**
 * Get a function that tests if a collection of notes is a proper superset of a
 * given set (it contains all its pitch classes and at least one more).
 *
 * @param {Set} set - an array of notes or a chroma set string to test against
 * @return {(subset: Set): boolean} a function that given a set
 * returns true if it is a superset of the first one
 * @example
 * Pcset.isSupersetOf(["C", "E", "G"])(["e6", "a", "c4", "g2"]); // => true
 * Pcset.isSupersetOf(["C", "E", "G"])(["c6", "e4", "g3"]); // => false
 */
export function isSupersetOf(set: Set) {
  const s = get(set);
  return (notes: Set): boolean => {
    const o = get(notes, { edo: s.edo });
    return (
      s.setNum !== 0 && s.chroma !== o.chroma && includesAll(o.chroma, s.chroma)
    );
  };
}

function includesAll(sup: PcsetChroma, sub: PcsetChroma): boolean {
  if (sup.length !== sub.length) return false;
  for (let i = 0; i < sub.length; i++) {
    if (sub[i] === "1" && sup[i] !== "1") return false;
  }
  return true;
}

/**
 * Get a function that tests if a note belongs to a pitch class set, ignoring
 * its octave. It returns false for an invalid note.
 *
 * @param {Array<string>} set - the base set to test against
 * @return {(note: string) => boolean} true if the note is included in the pcset
 *
 * @example
 * Pcset.isNoteIncludedIn(["C", "E", "G"])("C4"); // => true
 * Pcset.isNoteIncludedIn(["C", "E", "G"])("C#4"); // => false
 */
export function isNoteIncludedIn(set: Set) {
  const s = get(set);

  return (noteName: NoteName): boolean => {
    const n = note(noteName);
    return s && !n.empty && s.chroma.charAt(edoChroma(n, s.edo)) === "1";
  };
}

/** @deprecated Use Pcset.isNoteIncludedIn instead. */
export const includes = isNoteIncludedIn;

/**
 * Get a function that keeps the notes of a list that belong to a pitch class
 * set, ignoring octaves. The notes are returned as they were given.
 *
 * @param {Array|string} set - the pitch class set notes
 * @return {(notes: string[]) => string[]} a function that filters a note list
 *
 * @example
 * Pcset.filter(["C", "D", "E"])(["c2", "c#2", "d2", "c3", "c#3", "d3"]); // => ["c2", "d2", "c3", "d3"]
 * Pcset.filter(["C2"])(["c2", "c#2", "d2", "c3", "c#3", "d3"]); // => ["c2", "c3"]
 */
export function filter(set: Set) {
  const isIncluded = isNoteIncludedIn(set);
  return (notes: NoteName[]) => {
    return Array.isArray(notes) ? notes.filter(isIncluded) : [];
  };
}

export interface IntervalSetType extends Pcset {
  readonly name: string;
  readonly intervals: IntervalName[];
}

/**
 * Project dictionary types into an EDO, keeping those whose notes stay apart.
 * @private
 */
export function projectTypesToEdo<T extends IntervalSetType>(
  traditional: T[],
  microtonal: T[],
  edo: number,
): T[] {
  if (!Array.isArray(traditional) || !Array.isArray(microtonal)) return [];
  const inEdo = (type: T): T | undefined => {
    if (!Array.isArray(type?.intervals)) return undefined;
    const set = get(type.intervals, { edo });
    const tones = set.chroma.split("").filter((c) => c === "1").length;
    if (tones !== type.intervals.length) return undefined;
    return { ...type, ...set, name: type.name, intervals: type.intervals };
  };

  const types = traditional.map(inEdo).filter((t) => t) as T[];
  const profile = edoProfile(edo);
  if (profile.spelling === "fifths" && profile.sharp >= 2) {
    const seen = new globalThis.Set(types.map((t) => t.chroma));
    microtonal.forEach((type) => {
      const t = inEdo(type);
      if (t && !seen.has(t.chroma)) {
        seen.add(t.chroma);
        types.push(t);
      }
    });
  }
  return types;
}

/** @deprecated */
export default {
  get,
  chroma,
  num,
  intervals,
  chromas,
  isSupersetOf,
  isSubsetOf,
  isNoteIncludedIn,
  isEqual,
  filter,
  modes,
  notes,
  // deprecated
  pcset,
};

//// PRIVATE ////

// the smallest rotation that starts with a pitch class
function normalizeChroma(chroma: PcsetChroma): PcsetChroma | undefined {
  const edo = chroma.length;
  const twice = chroma + chroma;
  let best = -1;
  for (let i = 0; i < edo; i++) {
    if (chroma[i] !== "1") continue;
    if (best < 0) {
      best = i;
      continue;
    }
    for (let k = 1; k < edo; k++) {
      if (twice[i + k] !== twice[best + k]) {
        if (twice[i + k] < twice[best + k]) best = i;
        break;
      }
    }
  }
  return best < 0 ? undefined : twice.slice(best, best + edo);
}

function chromaToPcset(chroma: PcsetChroma): Pcset {
  const edo = chroma.length;
  const setNum = chromaToNumber(chroma);
  const normalized = normalizeChroma(chroma) ?? emptyChroma(edo);
  if (edo === 12 && setNum === 0) {
    return EmptyPcset;
  }

  const intervals = chromaToIntervals(chroma);

  return {
    empty: false,
    name: "",
    setNum,
    chroma,
    normalized,
    intervals,
    edo,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function listToChroma(set: any[], edo = 12): PcsetChroma {
  if (set.length === 0) {
    return emptyChroma(edo);
  }

  let pitch: Note | Interval | NotFound;
  const binary = new Array(edo).fill(0);
  // tslint:disable-next-line:prefer-for-of
  for (let i = 0; i < set.length; i++) {
    pitch = note(set[i]);
    // tslint:disable-next-line: curly
    if (pitch.empty) pitch = interval(set[i]);
    // tslint:disable-next-line: curly
    if (!pitch.empty) binary[edoChroma(pitch as Note | Interval, edo)] = 1;
  }
  return binary.join("");
}
