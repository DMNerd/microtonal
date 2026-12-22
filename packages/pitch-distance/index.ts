import { edoProfile, PitchCoordinates, pitch } from "@tonaljs/pitch";
import {
  IntervalLiteral,
  IntervalName,
  interval as asInterval,
  coordToInterval,
  edoPlainInterval,
} from "@tonaljs/pitch-interval";
import {
  NoteLiteral,
  NoteName,
  note as asNote,
  coordToNote,
} from "@tonaljs/pitch-note";

/**
 * Transpose a note by an interval.
 *
 * @param {string} note - the note or note name
 * @param {string} interval - the interval or interval name
 * @return {string} the transposed note name or empty string if not valid notes
 * @example
 * import { transpose } from "@tonaljs/core"
 * transpose("d3", "3M") // => "F#3"
 * transpose("D", "3M") // => "F#"
 * transpose("C", "3~", 24) // => "↑Eb" (a mid needs an EDO)
 * ["C", "D", "E", "F", "G"].map(pc => transpose(pc, "M3)) // => ["E", "F#", "G#", "A", "B"]
 */
export function transpose(
  noteName: NoteLiteral,
  intervalName: IntervalLiteral | [number, number],
  edo?: number,
): NoteName {
  const note = asNote(noteName);
  const ivl = Array.isArray(intervalName)
    ? undefined
    : asInterval(edoPlainInterval(asInterval(intervalName).name, edo));
  const intervalCoord = ivl ? ivl.coord : (intervalName as [number, number]);
  if (note.empty || !intervalCoord || intervalCoord.length < 2) {
    return "";
  }
  // ups count along the interval's direction: "-↑3M" lands below "-3M"
  const ups = note.ups + (ivl ? ivl.dir * ivl.ups : 0);
  const noteCoord = note.coord;
  const tr: PitchCoordinates =
    noteCoord.length === 1
      ? [noteCoord[0] + intervalCoord[0]]
      : [noteCoord[0] + intervalCoord[0], noteCoord[1] + intervalCoord[1]];
  const result = coordToNote(tr, ups);
  // a sharp moves nothing where a sharp is 0 steps: no sharps or flats
  if (edo !== undefined && result.alt && edoProfile(edo).sharp === 0) {
    const { step, oct } = result;
    return asNote({ step, alt: 0, oct, ups: result.ups }).name;
  }
  return result.name;
}

// Private
export function tonicIntervalsTransposer(
  intervals: string[],
  tonic: string | undefined | null,
) {
  const len = intervals.length;
  return (normalized: number) => {
    if (!tonic) return "";
    const index =
      normalized < 0 ? (len - (-normalized % len)) % len : normalized % len;
    const octaves = Math.floor(normalized / len);
    const root = transpose(tonic, [0, octaves]);
    return transpose(root, intervals[index]);
  };
}

/**
 * Find the interval distance between two notes or pitch classes.
 *
 * The written letters decide the interval number and its direction, even
 * when the sound goes the other way: C4 to B#3 is "-2d" and B#3 to Cb4 is
 * "2dd". Only a unison takes its direction from the sound: C4 to Cb4 is "-1A".
 *
 * If either note is a pitch class, the distance is between pitch classes:
 * a simple interval, ascending by letter (C# to Dbb is "2dd", C to Cb is "1d").
 *
 * @param {Note|string} from - the note or note name to calculate distance from
 * @param {Note|string} to - the note or note name to calculate distance to
 * @return {string} the interval name or empty string if not valid notes
 *
 */
export function distance(
  fromNote: NoteLiteral,
  toNote: NoteLiteral,
): IntervalName {
  const from = asNote(fromNote);
  const to = asNote(toNote);
  if (from.empty || to.empty) {
    return "";
  }

  const fcoord = from.coord;
  const tcoord = to.coord;
  const fifths = tcoord[0] - fcoord[0];
  const ups = to.ups - from.ups;
  if (fcoord.length === 2 && tcoord.length === 2) {
    return coordToInterval([fifths, tcoord[1] - fcoord[1]], false, ups).name;
  }
  // Between pitch classes, choose the octaves that keep the letter steps
  // ascending and within an octave (0 to 6), and keep the interval ascending
  // even when it sounds lower, like a diminished unison
  const octs = -Math.floor((fifths * 4) / 7);
  const p = pitch([fifths, octs, 1]);
  return asInterval(ups ? { ...p, ups } : p).name;
}
