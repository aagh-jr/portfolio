// The dotted animals the home page's scenes can show (DotScene.astro).
// To add one: trace its frames into a file beside horse.ts (a grid size and
// a list of frames, each a list of [column, row] dots), add it to ANIMALS
// below, then pass its name to a scene in src/pages/index.astro, e.g.
// <DotScene animal="dog" />, or to one member of a mixed herd. Any number
// of frames works.
import { GALLOP_COLS, GALLOP_ROWS, GALLOP_FRAMES } from "./horse";
import { GREYHOUND_COLS, GREYHOUND_ROWS, GREYHOUND_RUN_FRAMES } from "./greyhound";
import { DEER_COLS, DEER_ROWS, DEER_RUN_FRAMES } from "./deer";
import { BIRD_COLS, BIRD_ROWS, BIRD_FLY_FRAMES } from "./bird";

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
  greyhound: { cols: GREYHOUND_COLS, rows: GREYHOUND_ROWS, frames: GREYHOUND_RUN_FRAMES },
  deer: { cols: DEER_COLS, rows: DEER_ROWS, frames: DEER_RUN_FRAMES },
  bird: { cols: BIRD_COLS, rows: BIRD_ROWS, frames: BIRD_FLY_FRAMES },
} satisfies Record<string, DotAnimal>;

export type AnimalName = keyof typeof ANIMALS;

/** The horse's grid width. Every animal is drawn at the same dot spacing
    as the horse, so a scene's width scales with an animal's columns. */
export const BASE_COLS = GALLOP_COLS;

// Each scene draws its frames once under its own ids, so several scenes on
// one page don't share (and clash on) the same ids.
let sceneCount = 0;
export const nextSceneId = () => `dot-scene-${++sceneCount}`;
