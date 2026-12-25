import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  ASSIGN_SURFACE_TREATMENT,
  assignSurfaceTreatment,
  builtinCladdingPatterns,
  builtinFloorPatterns,
  builtinInteriorWallCoverings,
  builtinRoofingPatterns,
  exteriorRegionRef,
  getEntry,
  motifUnitSize,
  patternTreatment,
  roomSurfaceKey,
  treatmentForPattern,
  type SurfaceRef,
  type ProjectCommand,
} from '../../core'
import {
  LEFT_POINT,
  roomSurfaceAt,
  twoRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import { PatternPicker } from './pattern-picker'

const FLOOR_REF: SurfaceRef = { kind: 'floor', floorId: 'floor-1' }
const ROOF_REF: SurfaceRef = { kind: 'roof-plane', roofId: 'roof-1' }
const DECK_REF: SurfaceRef = { kind: 'roof-deck', roofId: 'roof-1' }
const WALL_REF: SurfaceRef = { kind: 'wall-face', wallId: 'wall-1', side: 'left' }
const PORCH_FLOOR_REF: SurfaceRef = { kind: 'porch-floor', porchId: 'porch-1' }
const ROOM_FLOOR_REF = roomSurfaceAt(twoRoomProject(), LEFT_POINT)
const ROOM_CEILING_REF = roomSurfaceAt(twoRoomProject(), LEFT_POINT, 'room-ceiling')
const ROOM_WALLS_REF = roomSurfaceAt(twoRoomProject(), LEFT_POINT, 'room-walls')
const OUTDOOR_FACE_REF = exteriorRegionRef('wall-1', 'left')
const STORY_EXTERIOR_REF: SurfaceRef = { kind: 'story-exterior', floorId: 'floor-1' }
const GABLE_OUTSIDE_REF: SurfaceRef = {
  kind: 'gable-wall',
  roofId: 'roof-1',
  edgeId: 'edge-1',
  side: 'outside',
}

function registryFinish(registry: typeof builtinFloorPatterns, id: string) {
  const entry = getEntry(registry, id)!
  return patternTreatment(id, motifUnitSize(entry.motif), entry.colors)
}

afterEach(cleanup)

describe('PatternPicker', () => {
  it.each([
    ['the floor of a story', FLOOR_REF],
    ['the floor of one room', ROOM_FLOOR_REF],
  ])('lists every seeded floor pattern for %s under the Floor pattern legend', (_, surface) => {
    render(<PatternPicker surface={surface} treatment={undefined} dispatch={vi.fn()} />)

    const group = screen.getByRole('group', { name: 'Floor pattern' })
    const patterns = Object.values(builtinFloorPatterns.entries)
    const names = ['Plain color', ...patterns.map((pattern) => pattern.name)]
    expect(within(group).getAllByRole('radio')).toHaveLength(names.length)
    for (const name of names) {
      expect(within(group).getByRole('radio', { name })).toBeInTheDocument()
    }
  })

  it('lists the three roofing patterns by name for a roof plane under the Roofing legend', () => {
    render(<PatternPicker surface={ROOF_REF} treatment={undefined} dispatch={vi.fn()} />)

    const group = screen.getByRole('group', { name: 'Roofing' })
    expect(
      within(group)
        .getAllByRole('radio')
        .map((radio) => radio.getAttribute('value')),
    ).toEqual(['plain-color', 'wood-shingles', 'slate', 'standing-seam-metal'])
    expect(within(group).getByRole('radio', { name: 'Wood shingles' })).toBeInTheDocument()
    expect(within(group).getByRole('radio', { name: 'Slate' })).toBeInTheDocument()
    expect(within(group).getByRole('radio', { name: 'Standing-seam metal' })).toBeInTheDocument()
  })

  it('lists the roofing patterns for the deck of a roof under the Roofing legend', () => {
    render(<PatternPicker surface={DECK_REF} treatment={undefined} dispatch={vi.fn()} />)

    const group = screen.getByRole('group', { name: 'Roofing' })
    expect(
      within(group)
        .getAllByRole('radio')
        .map((radio) => radio.getAttribute('value')),
    ).toEqual(['plain-color', 'wood-shingles', 'slate', 'standing-seam-metal'])
  })

  it('marks the active pattern as selected', () => {
    render(
      <PatternPicker
        surface={ROOF_REF}
        treatment={registryFinish(builtinRoofingPatterns, 'slate')}
        dispatch={vi.fn()}
      />,
    )

    expect(screen.getByRole('radio', { name: 'Slate' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Wood shingles' })).not.toBeChecked()
  })

  it('marks the active floor pattern as selected', () => {
    render(
      <PatternPicker
        surface={FLOOR_REF}
        treatment={registryFinish(builtinFloorPatterns, 'tile-grid')}
        dispatch={vi.fn()}
      />,
    )

    expect(screen.getByRole('radio', { name: 'Tile grid' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Parquet' })).not.toBeChecked()
  })

  it('assigns the chosen floor pattern with the motif unit size in millimeters and the registry colors', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    render(<PatternPicker surface={FLOOR_REF} treatment={undefined} dispatch={dispatch} />)

    await user.click(screen.getByRole('radio', { name: 'Parquet' }))

    const parquet = getEntry(builtinFloorPatterns, 'parquet')
    const expected = assignSurfaceTreatment(
      FLOOR_REF,
      patternTreatment('parquet', 100, parquet?.colors ?? []),
    )
    const sent = dispatch.mock.calls[0]?.[0] as ProjectCommand
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(sent.type).toBe(expected.type)
    expect(sent.params).toEqual(expected.params)
  })

  it('assigns slate to a roof plane with the motif unit size of the slate motif', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    render(<PatternPicker surface={ROOF_REF} treatment={undefined} dispatch={dispatch} />)

    await user.click(screen.getByRole('radio', { name: 'Slate' }))

    const slate = getEntry(builtinRoofingPatterns, 'slate')
    expect(slate).toBeDefined()
    expect(motifUnitSize(slate!.motif)).toBe(200)
    const expected = assignSurfaceTreatment(
      ROOF_REF,
      patternTreatment('slate', 200, slate?.colors ?? []),
    )
    const sent = dispatch.mock.calls[0]?.[0] as ProjectCommand
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(sent.type).toBe(expected.type)
    expect(sent.params).toEqual(expected.params)
  })

  it('assigns a floor pattern chosen for one room to that room alone', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    render(<PatternPicker surface={ROOM_FLOOR_REF} treatment={undefined} dispatch={dispatch} />)

    await user.click(screen.getByRole('radio', { name: 'Parquet' }))

    // The room has no record yet, so each command for it carries a record id of its own. The id is
    // new on every build of the command, and the key of the finish has to name the same one.
    const parquet = getEntry(builtinFloorPatterns, 'parquet')
    const sent = dispatch.mock.calls[0]?.[0] as ProjectCommand<typeof ASSIGN_SURFACE_TREATMENT>
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(sent.type).toBe('paint/assign')
    expect(sent.params.treatment).toEqual(patternTreatment('parquet', 100, parquet?.colors ?? []))
    expect(sent.params.room).toEqual({
      roomId: ROOM_FLOOR_REF.roomId,
      recordId: expect.stringMatching(/.+/),
    })
    expect(sent.params.key).toBe(roomSurfaceKey('room-floor', sent.params.room?.recordId ?? ''))
  })

  it.each([['the ceiling of one room', ROOM_CEILING_REF]])(
    'renders nothing for %s, which has no pattern family',
    (_, surface) => {
      const { container } = render(
        <PatternPicker surface={surface} treatment={undefined} dispatch={vi.fn()} />,
      )

      expect(container).toBeEmptyDOMElement()
    },
  )
})

describe('PatternPicker wall coverings', () => {
  it.each([
    ['a whole wall side', WALL_REF],
    ['the walls of one room', ROOM_WALLS_REF],
  ])('lists every wall covering for %s under the Wall covering legend', (_, surface) => {
    render(<PatternPicker surface={surface} treatment={undefined} dispatch={vi.fn()} />)

    const group = screen.getByRole('group', { name: 'Wall covering' })
    const coverings = Object.values(builtinInteriorWallCoverings.entries)
    const names = ['Plain color', ...coverings.map((covering) => covering.name)]
    expect(within(group).getAllByRole('radio')).toHaveLength(names.length)
    for (const name of names) {
      expect(within(group).getByRole('radio', { name })).toBeInTheDocument()
    }
  })
})

describe('PatternPicker claddings', () => {
  it.each([
    ['the outdoor face of a wall', OUTDOOR_FACE_REF],
    ['the outside of a story', STORY_EXTERIOR_REF],
    ['the outside of a gable wall', GABLE_OUTSIDE_REF],
  ])('lists the claddings by name for %s under the Cladding legend', (_, surface) => {
    render(<PatternPicker surface={surface} treatment={undefined} dispatch={vi.fn()} />)

    const radios = within(screen.getByRole('group', { name: 'Cladding' })).getAllByRole('radio')
    const names = [
      'Plain color',
      'Stucco',
      'Clapboard siding',
      'Shingle siding',
      'Board and batten',
      'Coursed stone',
      'Running bond',
      'One-third running bond',
      'Common bond',
      'English bond',
      'Flemish bond',
      'Stack bond',
    ]
    expect(radios).toHaveLength(names.length)
    names.forEach((name, index) => {
      expect(radios[index]).toHaveAccessibleName(name)
    })
  })

  it('assigns a cladding chosen for an outdoor face to that face', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    render(<PatternPicker surface={OUTDOOR_FACE_REF} treatment={undefined} dispatch={dispatch} />)

    await user.click(screen.getByRole('radio', { name: 'Clapboard siding' }))

    const clapboard = getEntry(builtinCladdingPatterns, 'clapboard')!
    const sent = dispatch.mock.calls[0]?.[0] as ProjectCommand<typeof ASSIGN_SURFACE_TREATMENT>
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(sent.type).toBe('paint/assign')
    expect(sent.params.key).toBe('wall-face:wall-1:left:exterior')
    expect(sent.params.treatment).toEqual(treatmentForPattern(clapboard))
  })
})

describe('PatternPicker on a porch', () => {
  it('lists every floor pattern for the deck under the Deck pattern legend', () => {
    render(<PatternPicker surface={PORCH_FLOOR_REF} treatment={undefined} dispatch={vi.fn()} />)

    const group = screen.getByRole('group', { name: 'Deck pattern' })
    expect(
      within(group)
        .getAllByRole('radio')
        .map((radio) => radio.getAttribute('value')),
    ).toEqual(['plain-color', ...Object.keys(builtinFloorPatterns.entries)])
  })

  it('assigns the chosen floor pattern to the deck', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    render(<PatternPicker surface={PORCH_FLOOR_REF} treatment={undefined} dispatch={dispatch} />)

    await user.click(screen.getByRole('radio', { name: 'Parquet' }))

    const parquet = getEntry(builtinFloorPatterns, 'parquet')!
    const expected = assignSurfaceTreatment(
      PORCH_FLOOR_REF,
      patternTreatment('parquet', motifUnitSize(parquet.motif), parquet.colors),
    )
    const sent = dispatch.mock.calls[0]?.[0] as ProjectCommand
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(sent.type).toBe(expected.type)
    expect(sent.params).toEqual(expected.params)
  })

  it.each<[string, SurfaceRef]>([
    ['a plane of the roof', { kind: 'porch-roof', porchId: 'porch-1', edgeId: 'south' }],
    ['the roof deck', { kind: 'porch-roof-deck', porchId: 'porch-1' }],
  ])('lists the roofing patterns for %s under the Roofing legend', (_name, surface) => {
    render(<PatternPicker surface={surface} treatment={undefined} dispatch={vi.fn()} />)

    const group = screen.getByRole('group', { name: 'Roofing' })
    expect(
      within(group)
        .getAllByRole('radio')
        .map((radio) => radio.getAttribute('value')),
    ).toEqual(['plain-color', ...Object.keys(builtinRoofingPatterns.entries)])
  })

  it.each<[string, SurfaceRef]>([
    ['ceiling', { kind: 'porch-ceiling', porchId: 'porch-1' }],
    ['columns', { kind: 'porch-part', porchId: 'porch-1', part: 'columns' }],
  ])('renders nothing for the %s', (_name, surface) => {
    const { container } = render(
      <PatternPicker surface={surface} treatment={undefined} dispatch={vi.fn()} />,
    )

    expect(container).toBeEmptyDOMElement()
  })
})
