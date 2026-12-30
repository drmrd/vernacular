import { describe, it, expect, afterEach } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import {
  builtinFloorPatterns,
  motifUnitSize,
  patternTreatment,
  roomSurfaceRef,
  solidTreatment,
  surfaceKey,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { GRASS } from '../paint/texture-picker-test-support'
import { expectInOrder } from './document-order-test-support'
import {
  PALETTE_COLOR,
  RECORDED_ROOM,
  SAMPLE_COLOR,
  STORY_FLOOR,
} from './room-finish-section-fixtures-test-support'
import { renderSection } from './room-finish-section-test-support'

afterEach(cleanup)

const OWN_FLOOR = roomSurfaceRef('room-floor', RECORDED_ROOM)
const OWN_CEILING = roomSurfaceRef('room-ceiling', RECORDED_ROOM)
const SOLID = solidTreatment(PALETTE_COLOR.color, 'matte')
const PATTERN = Object.values(builtinFloorPatterns.entries)[0]!
const PATTERNED = patternTreatment(PATTERN.id, motifUnitSize(PATTERN.motif), PATTERN.colors)

const group = (name: string) => screen.getByRole('group', { name })
const colorSearch = () => screen.getByLabelText('Search colors')
const perceivedColor = () => screen.getByText(SAMPLE_COLOR.srgbHex)

/** The textures are listed only once the installed ones have loaded. */
async function imageTextures(): Promise<HTMLElement> {
  await screen.findByRole('radio', { name: GRASS.name })
  return group('Image texture')
}

function renderPainted(surface: SurfaceRef, treatment: SurfaceTreatment): void {
  renderSection({
    paint: { [surfaceKey(surface)]: treatment },
    active: surface,
    sampled: surface,
  })
}

describe('the order of the pickers in the finish of a room', () => {
  it('is pattern, color, perceived color, "Finish", and textures for a floor in a solid color', async () => {
    renderPainted(OWN_FLOOR, SOLID)
    const textures = await imageTextures()

    expectInOrder([
      group('Surface'),
      group('Floor pattern'),
      colorSearch(),
      perceivedColor(),
      group('Finish'),
      textures,
    ])
  })

  it.each([
    ['this room', OWN_FLOOR],
    ['all rooms on this floor', STORY_FLOOR],
  ])('is the same without "Finish" for the patterned floor of %s', async (_, surface) => {
    renderPainted(surface, PATTERNED)
    const textures = await imageTextures()

    expectInOrder([
      group('Surface'),
      group('Floor pattern'),
      colorSearch(),
      perceivedColor(),
      textures,
    ])
    expect(screen.queryByRole('group', { name: 'Finish' })).not.toBeInTheDocument()
  })

  it('is color, "Finish", and textures for a ceiling, which has no pattern list', async () => {
    renderPainted(OWN_CEILING, SOLID)
    const textures = await imageTextures()

    expectInOrder([group('Surface'), colorSearch(), group('Finish'), textures])
    expect(screen.queryByRole('group', { name: 'Floor pattern' })).not.toBeInTheDocument()
  })
})

describe('the line of text in the finish of a room', () => {
  it.each<{ state: string; painted?: SurfaceRef; active?: SurfaceRef }>([
    { state: 'a room that follows its story' },
    { state: 'a room with its own floor finish', painted: OWN_FLOOR },
    { state: 'a room with its own ceiling finish', painted: OWN_CEILING, active: OWN_CEILING },
    { state: 'all rooms on this floor', active: STORY_FLOOR },
  ])('keeps the height of two lines for $state', ({ painted, active }) => {
    renderSection({
      ...(painted && { paint: { [surfaceKey(painted)]: SOLID } }),
      ...(active && { active }),
    })

    expect(document.querySelector('.finish-section__hint')).toHaveClass(
      'finish-section__hint',
      'finish-section__hint--two-lines',
    )
  })
})
