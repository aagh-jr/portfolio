// The dotted animals the home page's scenes can show (DotScene.astro).
// To add one: trace its frames into a file beside horse.ts (a grid size and
// a list of frames, each a list of [column, row] dots), add it to ANIMALS
// below, then pass its name to a scene in src/pages/index.astro, e.g.
// <DotScene animal="dog" />. Any number of frames works.
import { GALLOP_COLS, GALLOP_ROWS, GALLOP_FRAMES } from "./horse";

export type Dot = readonly [number, number];

export interface DotAnimal {
  /** grid width and height, in dots */
  cols: number;
  rows: number;
  /** one list of dots per frame, played in order */
  frames: ReadonlyArray<ReadonlyArray<Dot>>;
}

export const ANIMALS = {
  horse: { cols: GALLOP_COLS, rows: GALLOP_ROWS, frames: GALLOP_FRAMES },
} satisfies Record<string, DotAnimal>;

export type AnimalName = keyof typeof ANIMALS;

// Each scene draws its frames once under its own ids, so several scenes on
// one page don't share (and clash on) the same ids.
let sceneCount = 0;
export const nextSceneId = () => `dot-scene-${++sceneCount}`;
