import { expect, it } from 'vitest'
import { buildWallGraph, createWall, drawnWallNote, uncoveredParts } from '../index'

const partialNote = 'Part of this wall was already there.'
const coveredNote = 'This wall was already there.'

it('adds nothing when a rotated wall endpoint merges within the length tolerance', () => {
  const junction = { x: 0, y: 0 }
  const anchor = createWall({ x: -3000, y: 4000 }, junction, { id: 'anchor' })
  // A step of (-3, 4) is perpendicular to the saved run of (4000, 3000).
  const shifts = [
    { label: 'transverse shift', x: -3 / 8192, y: 4 / 8192, graphOmitsRetrace: true },
    {
      label: 'transverse and longitudinal shift',
      x: -1 / 8192,
      y: 11 / 16384,
      graphOmitsRetrace: false,
    },
  ]

  for (const { label, x, y, graphOmitsRetrace } of shifts) {
    const farEnd = { x: 4000 + x, y: 3000 + y }
    const walls = [anchor, createWall({ x, y }, farEnd, { id: 'diagonal' })]

    for (const { direction, draw } of [
      { direction: 'from the junction', draw: { start: junction, end: farEnd } },
      { direction: 'toward the junction', draw: { start: farEnd, end: junction } },
    ]) {
      const description = `${label}, ${direction}`
      if (graphOmitsRetrace) {
        const retrace = createWall(draw.start, draw.end, { id: 'rotated-retrace' })
        expect
          .soft(buildWallGraph([...walls, retrace]).edges, description)
          .not.toContainEqual(expect.objectContaining({ wallId: retrace.id }))
      }
      expect.soft(uncoveredParts(walls, draw), description).toEqual([])
      expect.soft(drawnWallNote(walls, draw), description).toBe(coveredNote)
    }
  }
})

it('keeps a longer extension up to the saved end plane of a rotated merged wall', () => {
  const junction = { x: 0, y: 0 }
  const farEnd = { x: 4000 - 1 / 8192, y: 3000 + 11 / 16384 }
  const walls = [
    createWall({ x: -3000, y: 4000 }, junction, { id: 'anchor' }),
    createWall({ x: -1 / 8192, y: 11 / 16384 }, farEnd, { id: 'diagonal' }),
  ]
  // The saved start lies 5/16384 mm along the merged wall line from the junction.
  const fraction = 5 / 16384 / Math.hypot(farEnd.x, farEnd.y)
  const boundary = {
    x: expect.closeTo(farEnd.x * fraction, 6),
    y: expect.closeTo(farEnd.y * fraction, 6),
  }
  const behind = { x: -farEnd.x / 2 ** 21, y: -farEnd.y / 2 ** 21 }

  for (const { draw, exposed } of [
    { draw: { start: behind, end: farEnd }, exposed: { start: behind, end: boundary } },
    { draw: { start: farEnd, end: behind }, exposed: { start: boundary, end: behind } },
  ]) {
    expect.soft(uncoveredParts(walls, draw)).toEqual([exposed])
    expect.soft(drawnWallNote(walls, draw)).toBe(partialNote)
  }
})
