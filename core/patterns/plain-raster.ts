import type { CellLineTest, PatternCell } from './pattern-motif'

const PLAIN_CELL_SIDE = 1000

/** One repeat cell in millimeters. A pattern with no line looks the same at any size. */
export function plainCellSize(): PatternCell {
  return { width: PLAIN_CELL_SIDE, height: PLAIN_CELL_SIDE }
}

/** The test of a pattern with no line: no point lies on one. */
export function plainLineTest(): CellLineTest {
  return () => false
}
