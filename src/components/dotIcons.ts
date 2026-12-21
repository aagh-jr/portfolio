// Dotted nav icons, drawn on an 11 x 11 dot grid (24 x 24 viewBox).
// "#" is a dot. Same bitmaps as the icon set in dotted-icons/make_icons.py.
// dotIcon(name) returns the <circle> markup for an <svg viewBox="0 0 24 24">.

const GRID = 11;
const PITCH = 24 / GRID;
const R = (PITCH * 0.42).toFixed(3);

const BITMAPS = {
  "folder": [
    "...........",
    ".###.......",
    "#...#......",
    "#....#####.",
    "#.........#",
    "#.........#",
    "#.........#",
    "#.........#",
    "#.........#",
    ".#########.",
  ],
  "folder-open": [
    "...........",
    ".###.......",
    "#...#......",
    "#....####..",
    "#.......#..",
    "#...#######",
    "#..#.....#.",
    "#.#.....#..",
    "##.....#...",
    "#######....",
  ],
  "toy-block": [
    ".....#.....",
    "...##.##...",
    ".##.....##.",
    "#..##.##..#",
    "#....#....#",
    "#....#....#",
    "#....#....#",
    "#....#....#",
    ".##..#..##.",
    "...##.##...",
    ".....#.....",
  ],
  "person": [
    "....###....",
    "...#...#...",
    "...#...#...",
    "...#...#...",
    "....###....",
    "...........",
    "...#####...",
    "..#.....#..",
    ".#.......#.",
    ".#.......#.",
    ".#.......#.",
  ],
  "document-fold-lines": [
    ".######....",
    ".#.....#...",
    ".#.###..#..",
    ".#.......#.",
    ".#.#####.#.",
    ".#.......#.",
    ".#.#####.#.",
    ".#.......#.",
    ".#.###...#.",
    ".#.......#.",
    ".#########.",
  ],
} as const;

export type DotIconName = keyof typeof BITMAPS;

export function dotIcon(name: DotIconName): string {
  const rows = BITMAPS[name];
  const top = Math.floor((GRID - rows.length) / 2); // centre short bitmaps
  let svg = "";
  rows.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      if (ch !== "#") return;
      const cx = ((c + 0.5) * PITCH).toFixed(3);
      const cy = ((r + top + 0.5) * PITCH).toFixed(3);
      svg += `<circle cx="${cx}" cy="${cy}" r="${R}"/>`;
    });
  });
  return svg;
}
