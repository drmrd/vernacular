import { createPorch, DEFAULT_PORCH_CHEEK_WALLS, type Porch } from '../../core'
import { sceneOf, southWallEdges } from './porch-harness-fixtures'

// The `porch-stone-steps` scene: a stone deck level with the floor, on the south wall of the room of
// the porch fixtures. The deck stands 600 mm above the grade, so each flight has 4 risers of 150 mm
// and 3 treads. Nothing stands above the deck, so the treads and the cheek walls of both flights
// show whole from the harness camera, which looks from the south-east.

const DECK_LEFT_MM = 1200
const DECK_WIDTH_MM = 3600
const DECK_DEPTH_MM = 1800
const TREAD_DEPTH_MM = 300
const FRONT_STEPS_WIDTH_MM = 1500
const SIDE_STEPS_WIDTH_MM = 1200

/** A stone flight between sloped walls on the south side, and one between level walls on the east. */
function stonePorch(): Porch {
  return createPorch({
    id: 'porch-stone-steps',
    edges: southWallEdges(DECK_LEFT_MM, DECK_WIDTH_MM, DECK_DEPTH_MM),
    deckDrop: 0,
    deckMaterial: 'stone',
    steps: [
      {
        edgeId: 'south',
        position: DECK_WIDTH_MM / 2,
        width: FRONT_STEPS_WIDTH_MM,
        treadDepth: TREAD_DEPTH_MM,
        material: 'stone',
        cheekWalls: DEFAULT_PORCH_CHEEK_WALLS,
      },
      {
        edgeId: 'east',
        position: DECK_DEPTH_MM / 2,
        width: SIDE_STEPS_WIDTH_MM,
        treadDepth: TREAD_DEPTH_MM,
        material: 'stone',
        cheekWalls: { ...DEFAULT_PORCH_CHEEK_WALLS, top: 'level' },
      },
    ],
  })
}

/** The stone porch fixture, spread into `HARNESS_FIXTURES`. */
export const PORCH_STONE_STEPS_HARNESS_FIXTURES = {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'porch-stone-steps': sceneOf(stonePorch()),
} as const
