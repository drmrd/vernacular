import { screen, within } from '@testing-library/react'
import type { Bay, PorchSteps } from '../../../core'
import { houseWalls, southBay } from '../../../core/bay/bay-house-test-support'
import {
  BESIDE,
  cheekWalls,
  flight,
  GRADE_MM,
  porchOf,
} from '../../../core/porch/flight-beside-house-test-support'
import { textField } from '../live-inspector-test-support'
import { PORCH_REF, renderPorch, storedPorch } from './porch-inspector-test-support'

export const MOVED = 'Moved to the nearest place clear of a bay window.'
export const IN_THE_WAY = 'These steps run into a bay window. Move or remove them.'

/** Near the front of the side edge, where 1000 of width is flush with the front of the bay. */
const BESIDE_THE_BAY_MM = 900
/** Toward the house, where a side flight stands behind a hanging bay. */
const BEHIND_THE_BAY_MM = 1400
const LOW_WALL_MM = 10

export interface Setup {
  steps: PorchSteps
  bay?: Bay
  gradeElevation?: number
  deckDrop?: number
}

/** A flight on the east side of a porch west of the canted bay, which is 2000 long. */
export function renderBesideTheBay({ steps, bay = southBay(), gradeElevation, deckDrop }: Setup) {
  const porch = { ...porchOf(BESIDE, [steps], deckDrop), id: PORCH_REF.id }
  const { session } = renderPorch(porch, {
    gradeElevation: gradeElevation ?? GRADE_MM,
    walls: houseWalls(),
    bays: [bay],
  })
  const stored = () => storedPorch(session)!.steps[0]!
  return { session, stored }
}

export function eastSteps() {
  const steps = screen.getByRole('group', { name: 'Steps' })
  return within(within(steps).getByRole('group', { name: 'East steps' }))
}

export const field = (label: string) => textField(label, eastSteps())

/** 1000 wide, flush with the front of the bay. */
export const NARROW: Setup = { steps: flight('east', BESIDE_THE_BAY_MM, { width: 1000 }) }

/** Low level cheek walls, which pass under a bay on brackets until they are raised. */
export const UNDER_A_HANGING_BAY: Setup = {
  steps: flight('east', BEHIND_THE_BAY_MM, {
    material: 'stone',
    cheekWalls: cheekWalls('level', LOW_WALL_MM),
  }),
  bay: southBay({ support: 'bracket' }),
  gradeElevation: -1500,
  deckDrop: 100,
}

export const TYPED_FIELDS = [
  {
    label: 'Width',
    setup: NARROW,
    first: '1.6',
    atFirst: { width: 1600 },
    moved: 849.93,
    second: '1.2',
    back: 900,
  },
  {
    label: 'Tread depth',
    setup: { steps: flight('east', BEHIND_THE_BAY_MM, { treadDepth: 180 }) },
    first: '0.3',
    atFirst: { treadDepth: 300 },
    moved: 969.93,
    second: '0.19',
    back: 1400,
  },
  {
    label: 'Cheek wall height',
    setup: UNDER_A_HANGING_BAY,
    first: '0.3',
    atFirst: { cheekWalls: { height: 300 } },
    moved: 800,
    second: '0.02',
    back: 1400,
  },
]
