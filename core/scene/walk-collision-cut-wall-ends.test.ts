import { describe, expect, it } from 'vitest'

import { resolveWalkCollision, sweepWalkCollision, type WallSegment } from './walk-collision'

const RADIUS_MM = 200

/** A piece 600 thick from (1000, 2000) to (2800, 4400), so along (0.6, 0.8) and across (-0.8, 0.6). */
const SLANTED: WallSegment = {
  start: { x: 1000, z: 2000 },
  end: { x: 2800, z: 4400 },
  thickness: 600,
}

describe('the flat end of a slanted wall piece', () => {
  // Each walker stands 100 past the jamb and 200 across from the centerline.
  it.each([
    {
      name: 'end',
      cut: { squareEnd: true },
      from: { x: 2700, z: 4600 },
      to: { x: 2760, z: 4680 },
    },
    {
      name: 'start',
      cut: { squareStart: true },
      from: { x: 780, z: 2040 },
      to: { x: 720, z: 1960 },
    },
  ])('pushes the walker straight off the flat $name to their radius', ({ cut, from, to }) => {
    const pushed = resolveWalkCollision(from, [{ ...SLANTED, ...cut }], RADIUS_MM)

    expect(pushed.x).toBeCloseTo(to.x, 6)
    expect(pushed.z).toBeCloseTo(to.z, 6)
  })
})

/** The two pieces of a partition beside a doorway of 320, narrower than the walker. */
const WEST: WallSegment = {
  start: { x: -2000, z: 0 },
  end: { x: -160, z: 0 },
  thickness: 100,
  squareEnd: true,
}
const EAST: WallSegment = {
  start: { x: 160, z: 0 },
  end: { x: 2000, z: 0 },
  thickness: 100,
  squareStart: true,
}
const FAR_UNCUT_WALL: WallSegment = { start: { x: -2000, z: 3000 }, end: { x: 2000, z: 3000 } }
/**
 * Where a walker coming down the middle of the doorway first touches the jamb
 * corners, 160 across and 50 out: its radius of 200 reaches 120 further.
 */
const JAMB_CONTACT_Z_MM = 170

describe('a squeeze past a jamb', () => {
  // The push off the later piece leaves the walker too near the earlier one.
  it.each([
    { jamb: 'ends', pieces: [WEST, EAST] },
    { jamb: 'starts', pieces: [EAST, WEST] },
  ])('is refused at the jamb where the earlier piece $jamb', ({ pieces }) => {
    const reached = sweepWalkCollision(
      { x: 0, z: 600 },
      { x: 0, z: -600 },
      { segments: [...pieces, FAR_UNCUT_WALL], radius: RADIUS_MM },
    )

    expect(reached.z).toBeGreaterThanOrEqual(JAMB_CONTACT_Z_MM)
  })

  // Four steps of 175 lead from the start to the end between the walls.
  it.each([
    { name: 'is refused', gap: 300, x: -225 },
    { name: 'is taken', gap: 400, x: 300 },
  ])('$name in a gap of $gap between walls that are cut at neither end', ({ gap, x }) => {
    const sides: WallSegment[] = [
      { start: { x: 0, z: 0 }, end: { x: 1000, z: 0 } },
      { start: { x: 0, z: gap }, end: { x: 1000, z: gap } },
    ]

    const reached = sweepWalkCollision(
      { x: -400, z: gap / 2 },
      { x: 300, z: gap / 2 },
      { segments: sides, radius: RADIUS_MM },
    )

    expect(reached.x).toBeCloseTo(x, 6)
    expect(reached.z).toBeCloseTo(gap / 2, 6)
  })
})
