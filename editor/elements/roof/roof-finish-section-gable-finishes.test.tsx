import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  assignSurfacePaint,
  assignSurfaceTreatment,
  builtinCladdingPatterns,
  builtinInteriorWallCoverings,
  clearSurfacePaint,
  getEntry,
  outdoorFaceDrawList,
  patternInColor,
  solidTreatment,
  treatmentForPattern,
  type SurfaceTreatment,
} from '../../../core'
import { DISTINCT_COLORS, claddingOf } from '../../paint/cladding-values-fixtures-test-support'
import { GRASS } from '../../paint/texture-picker-test-support'
import {
  EAST_INSIDE,
  EAST_OUTSIDE,
  ROOF,
  STORY,
  choose,
  eastGableWall,
  partsOf,
  press,
  renderGables,
} from './roof-finish-section-gables-test-support'

afterEach(cleanup)

const [FIRST, SECOND] = DISTINCT_COLORS as [
  (typeof DISTINCT_COLORS)[number],
  (typeof DISTINCT_COLORS)[number],
]
const SHINGLES = treatmentForPattern(getEntry(builtinCladdingPatterns, 'shingle-siding')!)
const STONE = claddingOf('coursed-stone')
const PAPER = treatmentForPattern(getEntry(builtinInteriorWallCoverings, 'striped-wallpaper')!)
const SOLID = solidTreatment(FIRST.color, 'matte')

const SIDES = [
  {
    side: 'outside',
    surface: EAST_OUTSIDE,
    legend: 'Cladding',
    pattern: 'Shingle siding',
    treatment: SHINGLES,
  },
  {
    side: 'inside',
    surface: EAST_INSIDE,
    legend: 'Wall covering',
    pattern: 'Striped wallpaper',
    treatment: PAPER,
  },
]

const group = (name: string) => within(screen.getByRole('group', { name }))
const queryGroup = (name: string) => screen.queryByRole('group', { name })
const clearButtons = () => screen.queryAllByRole('button', { name: /^(Same as|No finish)/ })

/** The east gable wall as it stands over a wall of the story. */
const OVER_A_WALL = {
  ...eastGableWall(),
  outsideFallbacks: outdoorFaceDrawList('east-wall', 'right', 'f1'),
}
const [, WALL_SIDE] = outdoorFaceDrawList('east-wall', 'right', 'f1')
const overAWall = partsOf(ROOF, { gableWalls: [OVER_A_WALL] })

describe.each(SIDES)('the $side of a gable', ({ surface, legend, pattern, treatment }) => {
  it(`lists its patterns under "${legend}" and no others`, () => {
    renderGables({ active: surface })

    expect(group(legend).getByRole('radio', { name: pattern })).not.toBeChecked()
    const other = legend === 'Cladding' ? 'Wall covering' : 'Cladding'
    expect(queryGroup(other)).not.toBeInTheDocument()
  })

  it('assigns the chosen pattern to that side alone', async () => {
    const { dispatch } = renderGables({ active: surface })

    await choose(pattern)

    expect(dispatch.mock.calls).toStrictEqual([[assignSurfaceTreatment(surface, treatment)]])
  })

  it('offers the installed images and stores one on that side', async () => {
    const { entry } = renderGables({ active: surface })

    await userEvent.click(await screen.findByRole('radio', { name: GRASS.name }))

    expect(entry(surface)).toMatchObject({ kind: 'tiled-image', texture: GRASS.reference })
  })

  it('offers a sheen for a plain color and stores it on that side', async () => {
    const { dispatch } = renderGables({ active: surface, paint: [[surface, SOLID]] })

    await userEvent.click(group('Finish').getByRole('radio', { name: 'Gloss' }))

    expect(dispatch.mock.calls).toStrictEqual([[assignSurfacePaint(surface, FIRST.color, 'gloss')]])
  })

  it('offers no sheen for a pattern', () => {
    renderGables({ active: surface, paint: [[surface, treatment]] })

    expect(group(legend).getByRole('radio', { name: pattern })).toBeChecked()
    expect(queryGroup('Finish')).not.toBeInTheDocument()
  })
})

describe('what the outside of a gable shows with no finish of its own', () => {
  const overStory: [string, SurfaceTreatment] = ['Coursed stone', STONE]

  it.each<[string, [typeof STORY, SurfaceTreatment][]]>([
    [overStory[0], [[STORY, overStory[1]]]],
    [
      'Shingle siding',
      [
        [STORY, STONE],
        [WALL_SIDE!, SHINGLES],
      ],
    ],
  ])('is the first surface below it that has a finish: %s', (pattern, paint) => {
    renderGables({ parts: overAWall, active: EAST_OUTSIDE, paint })

    expect(group('Cladding').getByRole('radio', { name: pattern })).toBeChecked()
    expect(clearButtons()).toEqual([])
  })

  it('is copied to the gable with the new color when a color is chosen', async () => {
    const { entry } = renderGables({ active: EAST_OUTSIDE, paint: [[STORY, SHINGLES]] })

    await press(SECOND.name)

    expect(SHINGLES.kind).toBe('pattern')
    if (SHINGLES.kind !== 'pattern') return
    expect(entry(EAST_OUTSIDE)).toStrictEqual(patternInColor(SHINGLES, SECOND.color))
    expect(entry(STORY)).toStrictEqual(SHINGLES)
  })
})

describe('the button that clears the finish of a gable side', () => {
  it.each([
    { label: 'Same as the wall below', on: 'outside over a wall', surface: EAST_OUTSIDE },
    { label: 'Same as the story', on: 'outside with no wall below', surface: EAST_OUTSIDE },
    { label: 'No finish', on: 'inside', surface: EAST_INSIDE },
  ])('reads "$label" on the $on and clears that side alone', async ({ label, surface }) => {
    const parts = label === 'Same as the story' ? partsOf(ROOF) : overAWall
    const paint: [typeof STORY, SurfaceTreatment][] = [
      [STORY, STONE],
      [surface, SOLID],
    ]
    const { dispatch, entry } = renderGables({ parts, active: surface, paint })

    await press(label)

    expect(dispatch.mock.calls).toStrictEqual([[clearSurfacePaint(surface)]])
    expect(entry(STORY)).toStrictEqual(STONE)
  })

  it('is not offered inside, which shows its own finish alone', () => {
    const paint: [typeof STORY, SurfaceTreatment][] = [
      [STORY, STONE],
      [WALL_SIDE!, SHINGLES],
    ]

    renderGables({ parts: overAWall, active: EAST_INSIDE, paint })

    expect(group('Wall covering').getByRole('radio', { name: 'Plain color' })).toBeChecked()
    expect(screen.queryAllByRole('button', { name: FIRST.name, pressed: true })).toEqual([])
    expect(clearButtons()).toEqual([])
  })
})

describe('the values of a pattern on a gable', () => {
  it.each([
    { surface: EAST_OUTSIDE, treatment: STONE, color: 'Mortar', size: 'Course height' },
    { surface: EAST_INSIDE, treatment: PAPER, color: 'Pattern color', size: 'Repeat' },
  ])('are its second color, "$color", and its size', ({ surface, treatment, color, size }) => {
    renderGables({ active: surface, paint: [[surface, treatment]] })

    expect(screen.getByRole('group', { name: color })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: size })).toBeInTheDocument()
  })

  it('stores a copy on the gable when the cladding of the story is changed there', async () => {
    const { entry } = renderGables({ active: EAST_OUTSIDE, paint: [[STORY, STONE]] })

    await userEvent.click(group('Mortar').getByRole('button', { name: SECOND.name }))

    expect(STONE.kind).toBe('pattern')
    if (STONE.kind !== 'pattern') return
    expect(entry(EAST_OUTSIDE)).toStrictEqual({
      ...STONE,
      colors: [STONE.colors[0], SECOND.color],
    })
    expect(entry(STORY)).toStrictEqual(STONE)
  })
})
