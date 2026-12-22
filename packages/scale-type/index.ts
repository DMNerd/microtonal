import {
  EmptyPcset,
  modes,
  get as pcset,
  Pcset,
  PcsetChroma,
  PcsetNum,
  projectTypesToEdo,
} from "@tonaljs/pcset";
import { edoKey, edoOption, isEdo } from "@tonaljs/pitch";
import { edoIntervalNames, interval } from "@tonaljs/pitch-interval";
import data, { FAMILIES } from "./data";
import microtonalData from "./microtonal-data";
import temperamentData from "./temperament-data";

/**
 * Properties for a scale in the scale dictionary. It's a pitch class set
 * properties with the following additional information:
 * - name: the scale name
 * - aliases: alternative list of names
 * - intervals: an array of interval names
 * - family: the parent scale it's a mode of ("" if it's not a mode of one of
 *   tonal's families: major, melodic minor, harmonic minor, harmonic major,
 *   neapolitan major, neapolitan minor, double harmonic major and major
 *   pentatonic)
 * - degree: the degree of the parent scale the mode starts on, from 1 (0 if it
 *   has no family)
 */
export interface ScaleType extends Pcset {
  readonly name: string;
  readonly aliases: string[];
  readonly family: string;
  readonly degree: number;
}

export const NoScaleType: ScaleType = {
  ...EmptyPcset,
  intervals: [],
  aliases: [],
  family: "",
  degree: 0,
};

type Family = { family: string; degree: number };
const NoFamily: Family = { family: "", degree: 0 };
const families: Record<PcsetChroma, Family> = Object.create(null);
FAMILIES.forEach(([ivls, family]) => {
  modes(ivls.split(" ")).forEach((chroma, i) => {
    families[chroma] = { family, degree: i + 1 };
  });
});

// The names of a dictionary row, after its intervals
type RowNames<Row> = Row extends readonly [
  string,
  ...infer Names extends readonly string[],
]
  ? Names[number]
  : never;

/**
 * The names and aliases of the scale types in tonal's dictionary, such as
 * "major", "ionian", "major pentatonic" or "dorian b5".
 */
export type KnownScaleTypeName = RowNames<(typeof data)[number]>;

// Any string is still a valid name, since `ScaleType.add` and
// `ScaleType.addAlias` add new ones and `get` also takes a chroma. The known
// names are there for editors to suggest: `string & {}` keeps them, where a
// plain `string` would swallow them.
/**
 * A scale type name. Any string is accepted; editors suggest the names and
 * aliases in tonal's dictionary (`KnownScaleTypeName`), such as "major",
 * "dorian" or "major pentatonic".
 */
export type ScaleTypeName = KnownScaleTypeName | (string & {});

let dictionary: ScaleType[] = [];
// scales with ups or downs: in 12-EDO they would clash with other scales
let microtonal: ScaleType[] = [];
let index: Record<ScaleTypeName | PcsetChroma | PcsetNum, ScaleType> =
  Object.create(null);
let edoCache: Record<string, ScaleType[]> = {};
let temperaments: Temperament[] = [];
let temperamentCache: Record<string, ScaleType | undefined> = {};

export interface Temperament {
  name: string;
  size: number;
  generator: number;
  periods: number;
  edos: number[];
}

/**
 * Get the names of all the scale types in the dictionary, in the dictionary
 * order.
 *
 * @example
 * ScaleType.names().slice(0, 3); // => ["major pentatonic", "major", "minor"]
 */
export function names() {
  return dictionary.map((scale) => scale.name);
}

/**
 * Get a scale type (a scale without tonic) by its name, alias, chroma or set
 * number. It returns an empty scale type (`{ empty: true, ... }`) if it's not in
 * the dictionary. The type has `name`, `aliases` and `intervals`, and `family`
 * and `degree` when it's a mode of a parent scale like "harmonic major".
 * To get a scale with notes, use `Scale.get`.
 *
 * @param {string | number} type - scale type name or alias, pitch class set
 * chroma or set number
 * @example
 * ScaleType.get("major").name; // => "major"
 * ScaleType.get("ionian").name; // => "major"
 * ScaleType.get("dorian").intervals; // => ["1P", "2M", "3m", "4P", "5P", "6M", "7m"]
 * ScaleType.get("101010110101").name; // => "lydian"
 * ScaleType.get("dorian b5").family; // => "harmonic major"
 * ScaleType.get("dorian b5").degree; // => 2
 * ScaleType.get("nonsense").empty; // => true
 * ScaleType.get("porcupine[7]", { edo: 22 }).intervals; // => ["1P", "↓2M", ...]
 */
export function get(
  type: ScaleTypeName | PcsetNum,
  options?: Partial<{ edo: number }>,
): ScaleType {
  const edo = edoOption(options);
  return (
    (edo !== undefined ? temperamentIn(String(type), edo) : undefined) ??
    index[type] ??
    NoScaleType
  );
}

/**
 * @deprecated Use ScaleType.get instead.
 */
export const scaleType = get;

/**
 * Get a copy of the list of all scale types in the dictionary.
 *
 * @example
 * ScaleType.all().length; // => 110
 * ScaleType.all()[0].name; // => "major pentatonic"
 */
export function all() {
  return dictionary.slice();
}

/**
 * @deprecated Use ScaleType.all instead.
 */
export const entries = all;

/**
 * Get every key that `ScaleType.get` accepts: names, aliases, chromas and set
 * numbers (as strings).
 *
 * @example
 * ScaleType.keys().slice(0, 3); // => ["2217", "2218", "2225"]
 */
export function keys() {
  return Object.keys(index);
}

/**
 * Remove every scale type from the dictionary, to define your own with
 * `ScaleType.add`. It changes the dictionary for the whole program.
 */
export function removeAll() {
  dictionary = [];
  microtonal = [];
  temperaments = [];
  index = Object.create(null);
  edoCache = {};
  temperamentCache = {};
}

/**
 * Return the list of scale types with ups or downs
 */
export function allMicrotonal(): ScaleType[] {
  return microtonal.slice();
}

/**
 * Get the scale types of an EDO, with their pitch class sets in that EDO
 * @example
 * ScaleType.forEdo(24).find(t => t.name === "rast").chroma
 */
export function forEdo(edo: number): ScaleType[] {
  if (!isEdo(edo)) return [];
  const key = edoKey(edo);
  if (!edoCache[key]) {
    const ofTemperaments = temperaments
      .filter((t) => t.edos.includes(edo))
      .map((t) => temperamentIn(t.name, edo))
      .filter((t): t is ScaleType => t !== undefined);
    edoCache[key] = [
      ...projectTypesToEdo(dictionary, microtonal, edo),
      ...ofTemperaments,
    ];
  }
  return edoCache[key].slice();
}

/**
 * Add the scale of a regular temperament, built in each of its EDOs by
 * stacking its generator (in cents) within a period (the octave by default)
 * @example
 * addTemperament("porcupine[7]", { size: 7, generator: 163, edos: [15, 22] })
 */
export function addTemperament(
  name: string,
  scale: Omit<Temperament, "name" | "periods"> & { periods?: number },
): void {
  temperaments.push({ periods: 1, ...scale, name });
  edoCache = {};
  temperamentCache = {};
}

/**
 * Return the list of temperament scales (see `addTemperament`)
 */
export function allTemperaments(): Temperament[] {
  return temperaments.slice();
}

function temperamentIn(name: string, edo: number): ScaleType | undefined {
  const t = temperaments.find((t) => t.name === name && t.edos.includes(edo));
  if (!t || !isEdo(edo)) return undefined;
  const key = `${edoKey(edo)}:${name}`;
  if (!(key in temperamentCache)) {
    const intervals = mosIntervals(t, edo);
    temperamentCache[key] = intervals && {
      ...pcset(intervals, { edo }),
      ...NoFamily,
      name,
      intervals,
      aliases: [],
    };
  }
  return temperamentCache[key];
}

// the brightest mode of the scale made by stacking the generator, if it has
// two step sizes in that EDO
function mosIntervals(t: Temperament, edo: number): string[] | undefined {
  const { size, generator, periods } = t;
  if (edo % periods || size % periods) return undefined;
  const period = edo / periods;
  const g = Math.round((generator * edo) / 1200) % period;
  const pcs = new Set<number>();
  for (let p = 0; p < periods; p++) {
    for (let k = 0; k < size / periods; k++) {
      pcs.add(p * period + ((k * g) % period));
    }
  }
  const sorted = [...pcs].sort((a, b) => a - b);
  const gaps = sorted.map((pc, i) => (sorted[i + 1] ?? edo) - pc);
  if (sorted.length !== size || new Set(gaps).size !== 2) return undefined;
  const brightest = gaps
    .map((_, i) => gaps.slice(i).concat(gaps.slice(0, i)))
    .reduce((a, b) => (isBrighter(b, a) ? b : a));
  const names = edoIntervalNames(edo);
  let step = 0;
  return ["1P", ...brightest.slice(0, -1).map((gap) => names[(step += gap)])];
}

function isBrighter(a: number[], b: number[]): boolean {
  const i = a.findIndex((gap, i) => gap !== b[i]);
  return i >= 0 && a[i] > b[i];
}

/**
 * Add a scale type to the dictionary, so `ScaleType.get` and `Scale.get` know
 * it, and return it. It changes the dictionary for the whole program.
 *
 * @param intervals - the interval names, like `["1P", "2M", "3M"]`
 * @param name - the scale type name
 * @param aliases - other names for the scale type
 *
 * @example
 * ScaleType.add(["1P", "2M", "3M", "5P"], "my tetra", ["tetra"]).name; // => "my tetra"
 * Scale.get("C tetra").notes; // => ["C", "D", "E", "G"]
 */
export function add(
  intervals: string[],
  name: string,
  aliases: string[] = [],
): ScaleType {
  const set = pcset(intervals);
  const microtonalScale =
    Array.isArray(intervals) && intervals.some((ivl) => interval(ivl).ups);
  // a scale with ups or downs belongs to no 12-EDO family
  const family = (!microtonalScale && families[set.chroma]) || NoFamily;
  const scale = { ...set, name, intervals, aliases, ...family };
  edoCache = {};
  index[scale.name] = scale;
  if (microtonalScale) {
    microtonal.push(scale);
  } else {
    dictionary.push(scale);
    index[scale.setNum] = scale;
    index[scale.chroma] = scale;
  }
  scale.aliases.forEach((alias) => addAlias(scale, alias));
  return scale;
}

/**
 * Add an alias (another name) to a scale type of the dictionary, so
 * `ScaleType.get` and `Scale.get` accept it. It changes the dictionary for the
 * whole program.
 *
 * @param scale - a scale type, as returned by `ScaleType.get`
 * @param alias - the new name
 *
 * @example
 * ScaleType.addAlias(ScaleType.get("major"), "ionian mode");
 * Scale.get("C ionian mode").notes; // => ["C", "D", "E", "F", "G", "A", "B"]
 */
export function addAlias(scale: ScaleType, alias: string) {
  index[alias] = scale;
}

data.forEach(([ivls, name, ...aliases]: readonly string[]) =>
  add(ivls.split(" "), name, aliases),
);
microtonalData.forEach(([ivls, name, ...aliases]: readonly string[]) =>
  add(ivls.split(" "), name, aliases),
);
temperamentData.forEach(([name, size, generator, periods, edos]) =>
  addTemperament(name, { size, generator, periods, edos }),
);

/** @deprecated */
export default {
  names,
  get,
  all,
  allMicrotonal,
  allTemperaments,
  addTemperament,
  forEdo,
  add,
  removeAll,
  keys,

  // deprecated
  entries,
  scaleType,
};
