const MINOR = /^(?:min|mi|m(?!aj)|-)/;
const TOKEN =
  /^(?:([24])sus(?!\d)|sus([24]?)|(7|9|11|13)maj(?!\d)|maj(7|9|11|13)|(add)?(?:(\d+)([+-](?!\d)|b(?![b\d])|#(?![#\d]))?|([+\-#b])(\d+)))/;
// What makes a symbol Czech: a sign after a number ("5+"), a slash between
// numbers ("7/5-") or a number before its word ("4sus", "7maj")
const CZECH =
  /\d(?:[+-](?!\d)|b(?![b\d])|#(?![#\d]))|-\d|\/|[24]sus(?!\d)|\dmaj(?!\d)/;
const SIGNS: Record<string, string> = { "+": "#", "-": "b" };

/**
 * Write a chord type as in Czech songbooks as a chart symbol: `7/5-` is
 * `7(b5)`, `mi9/maj7` is `mMaj7(9)` and `4sus` is `sus4`. It returns undefined
 * if the symbol isn't written that way.
 *
 * As in Czech notation, a ninth or higher has the notes below it when there is
 * no seventh in the symbol: `9-` is `7(b9)` and `11+` is `9(#11)`.
 *
 * @private
 */
export function czechToChart(symbol: string): string | undefined {
  const src = symbol.replace(/[−–]/g, "-");
  const minor = MINOR.exec(src)?.[0] ?? "";
  let rest = src.slice(minor.length);
  if (!CZECH.test(rest) || /(?:^|[(,])[\s)]*\/|\/[\s(),]*(?:\/|$)/.test(src))
    return undefined;
  // "9+" is Tonal's 9#5
  if (/^9\+/.test(src)) return undefined;

  const altered: [number, string][] = [];
  const added: string[] = [];
  const natural: number[] = [];
  let major = false;
  let sus = "";
  while ((rest = rest.replace(/^[\s/(),]+/, ""))) {
    const m = TOKEN.exec(rest);
    if (!m) return undefined;
    rest = rest.slice(m[0].length);
    const num = Number(m[6] ?? m[9]);
    const sign = m[7] ?? m[8] ?? "";
    if (/sus/.test(m[0])) {
      if (sus) return undefined;
      sus = "sus" + (m[1] ?? (m[2] || "4"));
    } else if (m[3] || m[4]) {
      major = true;
      natural.push(Number(m[3] ?? m[4]));
    } else if (m[5]) {
      added.push("add" + (SIGNS[sign] ?? sign) + num);
    } else if (sign) {
      if (![5, 9, 11, 13].includes(num)) return undefined;
      altered.push([num, (SIGNS[sign] ?? sign) + num]);
    } else {
      if (![6, 7, 9, 11, 13].includes(num)) return undefined;
      natural.push(num);
    }
  }

  const highest = Math.max(0, ...altered.map(([num]) => num));
  const base = natural.includes(7)
    ? 7
    : natural.includes(6)
      ? 6
      : natural.length
        ? Math.max(...natural)
        : highest > 9
          ? 9
          : highest === 9
            ? 7
            : 0;
  const head =
    (minor ? "m" : "") + (major ? (minor ? "Maj" : "maj") : "") + (base || "");
  const changes = [
    // with a seventh, the sixth is a 13th
    ...natural
      .filter((num) => num !== base)
      .map((num) => (num === 6 && base === 7 ? 13 : num)),
    ...altered.sort((a, b) => a[0] - b[0]).map(([, change]) => change),
    ...added,
    ...(sus ? [sus] : []),
  ];
  return changes.length ? `${head}(${changes.join(",")})` : head;
}
