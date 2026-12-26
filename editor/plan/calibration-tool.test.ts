import { describe, it, expect } from 'vitest'
import {
  advanceCalibrationTool,
  calibrationPreviewSegment,
  IDLE_CALIBRATION_TOOL,
  pixelToWorld,
  worldToPixel,
} from './calibration-tool'
import type { UnderlayPlacement } from '../../core'

const PLACEMENT: UnderlayPlacement = {
  offset: { x: 1000, y: 500 },
  millimetersPerPixel: 10,
  rotation: 0,
}
// The same image after an undo has put it at another place and scale.
const PLACEMENT_AFTER_UNDO: UnderlayPlacement = {
  offset: { x: 0, y: 0 },
  millimetersPerPixel: 5,
  rotation: 0,
}

describe('advanceCalibrationTool', () => {
  it('records the start on the first click without emitting a segment', () => {
    const result = advanceCalibrationTool(IDLE_CALIBRATION_TOOL, { x: 100, y: 100 })

    expect(result.state).toEqual({ phase: 'measuring', start: { x: 100, y: 100 } })
    expect(result.segment).toBeUndefined()
  })

  it('completes the segment and returns to idle on the second click', () => {
    const measuring = advanceCalibrationTool(IDLE_CALIBRATION_TOOL, { x: 100, y: 100 }).state
    const result = advanceCalibrationTool(measuring, { x: 500, y: 100 })

    expect(result.state).toEqual(IDLE_CALIBRATION_TOOL)
    expect(result.segment).toEqual({ start: { x: 100, y: 100 }, end: { x: 500, y: 100 } })
  })

  it('cancels a zero-length measurement back to idle without emitting a segment', () => {
    const measuring = advanceCalibrationTool(IDLE_CALIBRATION_TOOL, { x: 100, y: 100 }).state
    const result = advanceCalibrationTool(measuring, { x: 100, y: 100 })

    expect(result.state).toEqual(IDLE_CALIBRATION_TOOL)
    expect(result.segment).toBeUndefined()
  })
})

describe('the conversions between the plan and the image', () => {
  it('reads a plan point as the pixel of the image under it', () => {
    expect(worldToPixel({ x: 1200, y: 900 }, PLACEMENT)).toEqual({ x: 20, y: 40 })
  })

  it('places a pixel of the image where it is on the plan', () => {
    expect(pixelToWorld({ x: 20, y: 40 }, PLACEMENT)).toEqual({ x: 1200, y: 900 })
  })
})

describe('calibrationPreviewSegment', () => {
  const measuring = advanceCalibrationTool(IDLE_CALIBRATION_TOOL, { x: 20, y: 40 }).state
  const pointer = { x: 5000, y: 2400 }

  it('runs from where the first pixel is on the plan to the pointer', () => {
    expect(calibrationPreviewSegment(measuring, pointer, PLACEMENT)).toEqual({
      start: { x: 1200, y: 900 },
      end: pointer,
    })
  })

  it('starts at the new place of the first pixel once the image has changed', () => {
    expect(calibrationPreviewSegment(measuring, pointer, PLACEMENT_AFTER_UNDO)).toEqual({
      start: { x: 100, y: 200 },
      end: pointer,
    })
  })

  it('shows nothing while idle', () => {
    expect(calibrationPreviewSegment(IDLE_CALIBRATION_TOOL, pointer, PLACEMENT)).toBeUndefined()
  })

  it('shows nothing when the image has no placement', () => {
    expect(calibrationPreviewSegment(measuring, pointer, undefined)).toBeUndefined()
  })
})
