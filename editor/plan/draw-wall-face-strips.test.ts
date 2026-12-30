import { describe, expect, it } from 'vitest'
import { colorFromHex, solidTreatment } from '../../core'
import { drawPlan } from './draw-plan'
import { recordingContext, sampleWall } from './draw-plan-test-fixtures'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import { worldToScreen, type Viewport } from './viewport'

const SAGE_HEX = '#9aa583'
const FINISH_REACH_PX = 4.25
const DECIMALS = 6
const sage = solidTreatment(colorFromHex(SAGE_HEX), 'matte')

function planOfLoneWall(viewport: Viewport, paintedSide: 'left' | 'none') {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls: [sampleWall],
    viewport,
    width: 800,
    height: 600,
    selectedIds: new Set(),
    surfacePaint: {
      activeSurface: null,
      treatmentForFace: (_wallId, side) => (side === paintedSide ? sage : undefined),
    },
  })
  return recorder
}

describe('the finish of a wall face on the plan', () => {
  it.each([0.02, 0.08, 0.5])(
    'is filled from the face line to 4.25 px out, under the line, at a scale of %s',
    (scale) => {
      const viewport = { scale, offset: { x: 40, y: 100 } }
      const faceY = worldToScreen({ x: 0, y: sampleWall.thickness / 2 }, viewport).y

      const { paintedPaths } = planOfLoneWall(viewport, 'left')

      const strip = paintedPaths.findIndex(
        (path) => path.paint === 'fill' && path.style === SAGE_HEX,
      )
      const isFaceLine = paintedPaths.map(
        (path) =>
          path.paint === 'stroke' &&
          path.style === DEFAULT_PLAN_PALETTE.wall &&
          path.rings.some((line) => line.every(([, y]) => Math.abs(y - faceY) < 1e-6)),
      )
      const offsets = (paintedPaths[strip]?.rings ?? [])
        .flat()
        .map(([, y]) => Number((faceY - y).toFixed(DECIMALS)))
      expect([Math.min(...offsets), Math.max(...offsets)]).toEqual([0, FINISH_REACH_PX])
      expect(isFaceLine.lastIndexOf(true)).toBeGreaterThan(strip)
    },
  )

  it('adds no fill to the poche where nothing is painted', () => {
    const recorder = planOfLoneWall({ scale: 0.08 }, 'none')

    expect(recorder.fills).toEqual([DEFAULT_PLAN_PALETTE.poche])
  })
})
