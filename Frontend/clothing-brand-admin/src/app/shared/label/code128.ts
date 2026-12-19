/**
 * Code 128 (set B) barcodes, drawn as SVG, so a courier or a warehouse scanner can read the order
 * number off the label. Set B covers every printable ASCII character.
 */

// Bar and space widths (in modules) of each symbol 0–106; 103–105 are the start codes, 106 is stop.
const PATTERNS = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];
const START_B = 104;
const STOP = 106;

/** The symbol values for a text: start B, one per character, checksum, stop. Characters outside ASCII 32–126 become '?'. */
export function code128Values(text: string): number[] {
  const values = [...text].map(ch => {
    const c = ch.charCodeAt(0);
    return c >= 32 && c <= 126 ? c - 32 : '?'.charCodeAt(0) - 32;
  });
  const check = values.reduce((sum, v, i) => sum + v * (i + 1), START_B) % 103;
  return [START_B, ...values, check, STOP];
}

/** Bar runs: [isBar, width in modules], starting with a bar. */
export function code128Runs(text: string): [boolean, number][] {
  const runs: [boolean, number][] = [];
  for (const v of code128Values(text)) {
    [...PATTERNS[v]].forEach((w, i) => runs.push([i % 2 === 0, Number(w)]));
  }
  return runs;
}

/** How many modules wide the barcode of a text is, quiet zones included. */
export function code128Modules(text: string): number {
  return code128Runs(text).reduce((n, [, w]) => n + w, 0) + 20;
}

/** An SVG barcode, stretched to the width it is given, with quiet zones on both sides. */
export function code128Svg(text: string, heightModules = 40): string {
  const quiet = 10;
  let x = quiet;
  const bars: string[] = [];
  for (const [bar, w] of code128Runs(text)) {
    if (bar) bars.push(`<rect x="${x}" y="0" width="${w}" height="${heightModules}"/>`);
    x += w;
  }
  const width = x + quiet;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${heightModules}" preserveAspectRatio="none" shape-rendering="crispEdges" role="img" aria-label="Barcode ${text.replace(/[<>&"]/g, '')}"><rect width="${width}" height="${heightModules}" fill="#fff"/><g fill="#000">${bars.join('')}</g></svg>`;
}
