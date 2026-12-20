export interface Corner {
  x: number
  y: number
  height: number
}

/** The lower faces of the mansard sample, which are the same with a shallow upper slope or a deck. */
export const LOWER_CORNERS: Record<string, Corner[]> = {
  south: [
    { x: 0, y: 0, height: 3000 },
    { x: 10000, y: 0, height: 3000 },
    { x: 9000, y: 1000, height: 5000 },
    { x: 1000, y: 1000, height: 5000 },
  ],
  east: [
    { x: 10000, y: 0, height: 3000 },
    { x: 10000, y: 8000, height: 3000 },
    { x: 9000, y: 7000, height: 5000 },
    { x: 9000, y: 1000, height: 5000 },
  ],
  north: [
    { x: 10000, y: 8000, height: 3000 },
    { x: 0, y: 8000, height: 3000 },
    { x: 1000, y: 7000, height: 5000 },
    { x: 9000, y: 7000, height: 5000 },
  ],
  west: [
    { x: 0, y: 8000, height: 3000 },
    { x: 0, y: 0, height: 3000 },
    { x: 1000, y: 1000, height: 5000 },
    { x: 1000, y: 7000, height: 5000 },
  ],
}

export const UPPER_CORNERS: Record<string, Corner[]> = {
  south: [
    { x: 1000, y: 1000, height: 5000 },
    { x: 9000, y: 1000, height: 5000 },
    { x: 6000, y: 4000, height: 6500 },
    { x: 4000, y: 4000, height: 6500 },
  ],
  east: [
    { x: 9000, y: 1000, height: 5000 },
    { x: 9000, y: 7000, height: 5000 },
    { x: 6000, y: 4000, height: 6500 },
  ],
  north: [
    { x: 9000, y: 7000, height: 5000 },
    { x: 1000, y: 7000, height: 5000 },
    { x: 4000, y: 4000, height: 6500 },
    { x: 6000, y: 4000, height: 6500 },
  ],
  west: [
    { x: 1000, y: 7000, height: 5000 },
    { x: 1000, y: 1000, height: 5000 },
    { x: 4000, y: 4000, height: 6500 },
  ],
}

/** Rounds to whole millimeters; adding 0 turns a rounded -0 into 0. */
function roundMm(value: number): number {
  return Math.round(value) + 0
}

/** The corners ordered by position, so a failure shows coordinates and ignores where a face starts. */
export function sortedCorners(corners: readonly Corner[]): Corner[] {
  return corners
    .map(({ x, y, height }) => ({ x: roundMm(x), y: roundMm(y), height: roundMm(height) }))
    .sort((a, b) => a.x - b.x || a.y - b.y)
}

/** The sorted corners of each face by its edge id; a face without an edge id is left out. */
export function cornersByEdge(
  faces: readonly { edgeId?: string | undefined; corners: readonly Corner[] }[],
) {
  return Object.fromEntries(
    faces.flatMap((face) =>
      face.edgeId === undefined ? [] : [[face.edgeId, sortedCorners(face.corners)]],
    ),
  )
}

export function expectedCorners(table: Record<string, Corner[]>) {
  return Object.fromEntries(Object.entries(table).map(([edgeId, c]) => [edgeId, sortedCorners(c)]))
}
