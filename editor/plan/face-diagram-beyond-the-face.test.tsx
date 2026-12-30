// A shorter wall or a lower ceiling leaves a part that reaches past the face. A move of such a part
// never takes it farther out, and never shifts it along the other axis.

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  SECOND,
  THIRD,
  bandEdge,
  bandShape,
  cornerHandle,
  drag,
  edgeAfterCorner,
  mountDiagram,
  onlyChange,
  outlineShape,
  pressOnHandle,
  restoreDrawingBox,
  stubDrawingBox,
} from './face-diagram-test-support'

beforeEach(stubDrawingBox)
afterEach(restoreDrawingBox)

const PAST_THE_END = { x: 4300, y: 900 }

describe('an arrow key on a corner past the face', () => {
  it.each([
    { corner: PAST_THE_END, key: '{ArrowUp}', moved: { x: 4300, y: 910 } },
    { corner: PAST_THE_END, key: '{ArrowLeft}', moved: { x: 4290, y: 900 } },
    { corner: { x: -100, y: 900 }, key: '{ArrowUp}', moved: { x: -100, y: 910 } },
    { corner: { x: 1200, y: 2700 }, key: '{ArrowRight}', moved: { x: 1210, y: 2700 } },
  ])('moves $corner by the step alone for $key', async ({ corner, key, moved }) => {
    const diagram = mountDiagram(outlineShape(corner, SECOND, THIRD))

    await pressOnHandle(diagram, cornerHandle(1), key)

    expect(onlyChange(diagram)).toEqual(outlineShape(moved, SECOND, THIRD))
  })

  it('does not take the corner farther out', async () => {
    const diagram = mountDiagram(outlineShape(PAST_THE_END, SECOND, THIRD))

    await pressOnHandle(diagram, cornerHandle(1), '{ArrowRight}')

    expect(diagram.onChange).not.toHaveBeenCalled()
  })
})

describe('an arrow key on an edge that reaches past both ends of the face', () => {
  const BEYOND = [
    { x: -100, y: 300 },
    { x: 4400, y: 900 },
  ] as const

  it('moves it up without a slide along the wall', async () => {
    const diagram = mountDiagram(outlineShape(...BEYOND, THIRD))
    await edgeAfterCorner(diagram, 1)

    await diagram.user.keyboard('{ArrowUp}')

    const moved = [
      { x: -100, y: 310 },
      { x: 4400, y: 910 },
    ]
    expect(onlyChange(diagram)).toEqual(outlineShape(...moved, THIRD))
  })

  it.each(['{ArrowLeft}', '{ArrowRight}'])('does not move it for %s', async (key) => {
    const diagram = mountDiagram(outlineShape(...BEYOND, THIRD))
    await edgeAfterCorner(diagram, 1)

    await diagram.user.keyboard(key)

    expect(diagram.onChange).not.toHaveBeenCalled()
  })
})

const PAST = [
  { name: 'bottom', part: { bottomMm: -100 }, out: '{ArrowDown}', back: '{ArrowUp}' },
  { name: 'top', part: { topMm: 2700 }, out: '{ArrowUp}', back: '{ArrowDown}' },
  { name: 'left', part: { fromMm: -100 }, out: '{ArrowLeft}', back: '{ArrowRight}' },
  { name: 'right', part: { toMm: 4300 }, out: '{ArrowRight}', back: '{ArrowLeft}' },
] as const

describe('an edge of a band past the face', () => {
  it.each(PAST)('does not take the $name edge farther out', async ({ name, part, out }) => {
    const diagram = mountDiagram(bandShape(part))

    await pressOnHandle(diagram, bandEdge(name), out)

    expect(diagram.onChange).not.toHaveBeenCalled()
  })

  it.each([
    { ...PAST[0], moved: { bottomMm: -90 } },
    { ...PAST[1], moved: { topMm: 2690 } },
    { ...PAST[2], moved: { fromMm: -90 } },
    { ...PAST[3], moved: { toMm: 4290 } },
  ])('brings the $name edge back one step at a time', async ({ name, part, back, moved }) => {
    const diagram = mountDiagram(bandShape(part))

    await pressOnHandle(diagram, bandEdge(name), back)

    expect(onlyChange(diagram)).toEqual(bandShape(moved))
  })

  it.each([
    { name: 'bottom', part: PAST[0].part, bound: 'aria-valuemin', value: '-100' },
    { name: 'top', part: PAST[1].part, bound: 'aria-valuemax', value: '2700' },
    { name: 'left', part: PAST[2].part, bound: 'aria-valuemin', value: '-100' },
    { name: 'right', part: PAST[3].part, bound: 'aria-valuemax', value: '4300' },
  ] as const)('gives the $name edge its own place as $bound', ({ name, part, bound, value }) => {
    mountDiagram(bandShape(part))

    expect(bandEdge(name)).toHaveAttribute(bound, value)
  })
})

const OPPOSITE_PAST = [
  {
    name: 'bottom',
    part: { bottomMm: 2350, topMm: 2700 },
    key: 'ArrowUp',
    stopped: { bottomMm: 2400 },
    bound: 'aria-valuemax',
    limit: '2400',
  },
  {
    name: 'top',
    part: { bottomMm: -100, topMm: 50 },
    key: 'ArrowDown',
    stopped: { topMm: 0 },
    bound: 'aria-valuemin',
    limit: '0',
  },
  {
    name: 'left',
    part: { fromMm: 3950, toMm: 4300 },
    key: 'ArrowRight',
    stopped: { fromMm: 4000 },
    bound: 'aria-valuemax',
    limit: '4000',
  },
  {
    name: 'right',
    part: { fromMm: -100, toMm: 50 },
    key: 'ArrowLeft',
    stopped: { toMm: 0 },
    bound: 'aria-valuemin',
    limit: '0',
  },
] as const

describe('an edge of a band whose opposite edge is past the face', () => {
  it.each(OPPOSITE_PAST)(
    'stops the $name edge at the face on its way to the other edge',
    async ({ name, part, key, stopped }) => {
      const diagram = mountDiagram(bandShape(part))

      await pressOnHandle(diagram, bandEdge(name), `{Shift>}{${key}}{/Shift}`)

      expect(onlyChange(diagram)).toEqual(bandShape({ ...part, ...stopped }))
    },
  )

  it.each(OPPOSITE_PAST)(
    'gives the $name edge the end of the face as $bound',
    ({ name, part, bound, limit }) => {
      mountDiagram(bandShape(part))

      expect(bandEdge(name)).toHaveAttribute(bound, limit)
    },
  )
})

describe('a drag of a part past the face', () => {
  it('moves a corner up without a shift along the wall', () => {
    const diagram = mountDiagram(outlineShape(PAST_THE_END, SECOND, THIRD))

    drag(cornerHandle(1), PAST_THE_END, { x: 4300, y: 1200 })

    expect(onlyChange(diagram)).toEqual(outlineShape({ x: 4300, y: 1200 }, SECOND, THIRD))
  })

  it('brings the top of a band down to the pointer, still above the ceiling', () => {
    const diagram = mountDiagram(bandShape({ topMm: 2700 }))

    drag(bandEdge('top'), { x: 1700, y: 2700 }, { x: 1700, y: 2600 })

    expect(onlyChange(diagram)).toEqual(bandShape({ topMm: 2600 }))
  })

  it('does not take the top of a band farther out', () => {
    const diagram = mountDiagram(bandShape({ topMm: 2700 }))

    drag(bandEdge('top'), { x: 1700, y: 2700 }, { x: 1700, y: 2900 })

    expect(diagram.onChange).not.toHaveBeenCalled()
  })
})
