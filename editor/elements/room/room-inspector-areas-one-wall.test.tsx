import { describe, expect, it } from 'vitest'
import { act, screen } from '@testing-library/react'
import { updateFinishRegion, type FaceSpan, type FinishRegionPart } from '../../../core'
import { GROUND_FLOOR_ID } from '../../../core/commands/testing/room-record-fixtures'
import { PARTITION_WALL_ID } from '../../../core/commands/testing/room-finish-fixtures'
import { installFakeClock, typingUser } from '../../plan/live-field-test-support'
import {
  click,
  onlyRegion,
  renderOnAreas,
  twoRoomsWithRoundCeilings,
} from './room-inspector-areas-test-support'

installFakeClock()

const SOUTH = `${GROUND_FLOOR_ID}-south`
const WEST = `${GROUND_FLOOR_ID}-west`
const NORTH = `${GROUND_FLOOR_ID}-north`
const MIDDLE_PANEL = { from: { from: 'center', mm: -600 }, to: { from: 'center', mm: 600 } }

type Band = Extract<FinishRegionPart, { kind: 'band' }>

async function renderWithShape(shape: 'Accent panel' | 'Wrap around the corners') {
  const rendered = await renderOnAreas(twoRoomsWithRoundCeilings())
  await click(screen.getByRole('button', { name: 'Add an area' }))
  await click(screen.getByRole('menuitem', { name: new RegExp(`^${shape}`) }))
  const band = (): Band => {
    const [part] = onlyRegion(rendered.current()).parts
    if (part?.kind !== 'band') throw new Error('the area holds no band')
    return part
  }
  const spans = (): readonly FaceSpan[] => {
    const { run } = band()
    if (run.kind !== 'faces') throw new Error('the band names no walls')
    return run.spans
  }
  /** Writes the stretches of the walls over, as an edit by hand does. */
  const rewrite = (change: (span: FaceSpan) => FaceSpan): void => {
    const run = { kind: 'faces' as const, spans: spans().map(change) }
    const parts = [{ ...band(), run }]
    const { id } = onlyRegion(rendered.current())
    act(() => void rendered.session.dispatch(updateFinishRegion(id, { parts })))
  }
  return { ...rendered, spans, rewrite }
}

const wallList = () => screen.queryByRole('combobox', { name: 'Wall' })

async function moveTo(name: string): Promise<void> {
  await typingUser().selectOptions(screen.getByRole('combobox', { name: 'Wall' }), name)
}

/** The same stretch with `mm` where it held the 600 of a wrap. */
function withWidth(span: FaceSpan, mm: number): FaceSpan {
  const widened = (ref: FaceSpan['from']) => (ref?.mm === 600 ? { ...ref, mm } : ref)
  const from = widened(span.from)
  const to = widened(span.to)
  return { ...span, ...(from && { from }), ...(to && { to }) }
}

/** The length of the stretch that is measured from one end of each wall that is not whole. */
function widths(spans: readonly FaceSpan[]): Record<string, number> {
  const strips = spans.flatMap(({ wallId, from, to }) => {
    if (from?.from === 'end' && from.mm > 0) return [[wallId, from.mm] as const]
    if (to?.from === 'start' && to.mm > 0) return [[wallId, to.mm] as const]
    return []
  })
  return Object.fromEntries(strips)
}

describe('a shape of one wall added with a room selected', () => {
  it('starts on the first wall of a room that has no record yet', async () => {
    const { spans } = await renderWithShape('Accent panel')

    expect(spans()).toEqual([{ wallId: SOUTH, side: 'left', ...MIDDLE_PANEL }])
    expect(screen.getByRole('combobox', { name: 'Wall' })).toHaveDisplayValue('South wall')
  })

  it('moves to the wall chosen under "Wall"', async () => {
    const { spans } = await renderWithShape('Accent panel')

    await moveTo('East wall')

    expect(spans()).toEqual([{ wallId: PARTITION_WALL_ID, side: 'left', ...MIDDLE_PANEL }])
  })
})

describe('a wrap around the corners of a selected room', () => {
  it('starts on the first wall of the room with a part of each neighbor', async () => {
    const { spans } = await renderWithShape('Wrap around the corners')

    expect(screen.getByRole('combobox', { name: 'Wall' })).toHaveDisplayValue('South wall')
    expect(widths(spans())).toEqual({ [WEST]: 600, [PARTITION_WALL_ID]: 600 })
  })

  it('moves its two neighbors with it, each with its width', async () => {
    const { spans, rewrite } = await renderWithShape('Wrap around the corners')
    const chosenWidths: Record<string, number> = { [WEST]: 450, [PARTITION_WALL_ID]: 300 }
    rewrite((span) => withWidth(span, chosenWidths[span.wallId] ?? 600))

    await moveTo('East wall')

    expect(
      spans()
        .map((span) => span.wallId)
        .sort(),
    ).toEqual([NORTH, PARTITION_WALL_ID, SOUTH])
    expect(widths(spans())).toEqual({ [SOUTH]: 450, [NORTH]: 300 })
  })

  it('gives way to the checklist of walls once an edit by hand breaks its pattern', async () => {
    const { rewrite } = await renderWithShape('Wrap around the corners')
    expect(wallList()).toBeInTheDocument()

    rewrite((span) =>
      span.wallId === WEST
        ? { ...span, from: { from: 'start', mm: 0 }, to: { from: 'start', mm: 600 } }
        : span,
    )

    expect(wallList()).not.toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'South wall' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'North wall' })).not.toBeChecked()
  })
})
