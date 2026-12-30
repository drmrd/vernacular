import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import type { FinishRegionPart } from '../../../core'
import { regionKey } from '../../../core/commands/testing/finish-region-fixture'
import type { EditorSession } from '../../../session'
import {
  cornerHandle,
  restoreDrawingBox,
  stubDrawingBox,
} from '../../plan/face-diagram-test-support'
import { installFakeClock } from '../../plan/live-field-test-support'
import { PALETTE_COLOR } from '../../plan/room-finish-section-fixtures-test-support'
import { button } from '../../plan/room-finish-section-test-support'
import { typeAndPause } from '../live-inspector-test-support'
import { click, onlyRegion } from '../room/room-inspector-areas-test-support'
import { keyOn } from './wall-inspector-area-diagram-test-support'
import {
  addShape,
  chooseAnArea,
  renderWalls,
  roomWithAFourMeterSouthWall,
} from './wall-inspector-areas-test-support'

installFakeClock()

/** The south wall clicked on its face toward the room, with "An area" chosen. */
async function onTheSouthWall() {
  const rendered = renderWalls(roomWithAFourMeterSouthWall('east'))
  rendered.selectWall('south', { kind: 'wall-face', wallId: 'south', side: 'left' })
  await chooseAnArea()
  return rendered
}

async function addPart(label: string): Promise<void> {
  await click(button('Add a part'))
  await click(screen.getByRole('menuitem', { name: new RegExp(`^${label}`) }))
}

/** The two parts of the only area: a band on listed walls, and then a strip of ceiling. */
function wallAndCeiling(session: EditorSession) {
  const parts: readonly FinishRegionPart[] = onlyRegion(session.getProject()).parts
  const [wall, ceiling, ...others] = parts
  if (wall?.kind !== 'band' || wall.run.kind !== 'faces') {
    throw new Error('expected a band on listed walls')
  }
  if (ceiling?.kind !== 'ceiling-band' || others.length > 0) {
    throw new Error('expected one strip of ceiling after the band')
  }
  return { wall, spans: wall.run.spans, ceiling }
}

describe('"Wrap onto the ceiling" on a wall', () => {
  it('makes a band on the whole face and a strip of ceiling 600 deep on the same span', async () => {
    const { session } = await onTheSouthWall()

    await addShape('Wrap onto the ceiling')

    const { wall, spans, ceiling } = wallAndCeiling(session)
    expect(wall.bottom).toEqual({ from: 'bottom', mm: 0 })
    expect(wall.top).toEqual({ from: 'top', mm: 0 })
    expect(spans).toHaveLength(1)
    expect(spans[0]).toMatchObject({ wallId: 'south', side: 'left' })
    expect(spans[0]?.from ?? { from: 'start', mm: 0 }).toEqual({ from: 'start', mm: 0 })
    expect(spans[0]?.to ?? { from: 'end', mm: 0 }).toEqual({ from: 'end', mm: 0 })
    expect(ceiling).toEqual({ kind: 'ceiling-band', run: wall.run, depthMm: 600 })
  })

  it('adds as a part a strip of ceiling on the span of the first part of the area', async () => {
    const { session } = await onTheSouthWall()
    await addShape('Accent panel')
    const [panel] = onlyRegion(session.getProject()).parts

    await addPart('Wrap onto the ceiling')

    const { wall, ceiling } = wallAndCeiling(session)
    expect(wall).toEqual(panel)
    expect(ceiling).toEqual({ kind: 'ceiling-band', run: wall.run, depthMm: 600 })
  })
})

describe('a custom shape on a wall with a strip of the ceiling added', () => {
  beforeEach(stubDrawingBox)
  afterEach(restoreDrawingBox)

  /** The two parts of the only area: the outline on the wall, and then the strip of ceiling. */
  function outlineAndCeiling(session: EditorSession) {
    const [outline, ceiling, ...others] = onlyRegion(session.getProject()).parts
    if (outline?.kind !== 'outline' || ceiling?.kind !== 'ceiling-band' || others.length > 0) {
      throw new Error('expected an outline and then one strip of ceiling')
    }
    return { outline, ceiling }
  }

  async function withBothParts() {
    const rendered = await onTheSouthWall()
    await addShape('Custom shape')
    await addPart('Wrap onto the ceiling')
    return rendered
  }

  it('has the strip 600 deep along the whole wall of the shape', async () => {
    const { session } = await withBothParts()

    const run = { kind: 'faces', spans: [{ wallId: 'south', side: 'left' }] }
    expect(outlineAndCeiling(session).ceiling).toEqual({ kind: 'ceiling-band', run, depthMm: 600 })
  })

  it('keeps the diagram of the shape, where a key still moves a corner', async () => {
    const { session } = await withBothParts()
    const before = outlineAndCeiling(session)
    await click(button('Part 1, a shape on a wall'))

    await keyOn(cornerHandle(1), '{ArrowRight}')

    const { outline, ceiling } = outlineAndCeiling(session)
    const [first, ...others] = before.outline.corners
    expect(first?.along).toEqual({ from: 'start', mm: 600 })
    expect(outline.corners).toEqual([{ ...first, along: { from: 'start', mm: 590 } }, ...others])
    expect(ceiling).toEqual(before.ceiling)
  })
})

describe('a color carried 450 onto the next walls and the ceiling', () => {
  it('is one area with two parts and one finish', async () => {
    const { session } = await onTheSouthWall()
    await addShape('Wrap around the corners')
    await click(button(PALETTE_COLOR.name))
    const strips = screen
      .getAllByRole<HTMLInputElement>('textbox', { name: /^(East|West) wall, (from|to)$/ })
      .filter((field) => field.value === '600')
    expect(strips).toHaveLength(2)
    for (const strip of strips) await typeAndPause(strip, '450')

    await addPart('Wrap onto the ceiling')
    await typeAndPause(screen.getByRole('textbox', { name: /depth/i }), '450')

    const { wall, spans, ceiling } = wallAndCeiling(session)
    expect(spans.map(({ wallId }) => wallId).sort()).toEqual(['east', 'south', 'west'])
    expect(ceiling).toEqual({ kind: 'ceiling-band', run: wall.run, depthMm: 450 })
    const { id } = onlyRegion(session.getProject())
    expect(Object.keys(session.getProject().paint ?? {})).toEqual([regionKey(id)])
  })
})
