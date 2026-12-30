import { afterEach, describe, it, expect } from 'vitest'
import { renderHook, act, cleanup } from '@testing-library/react'
import { createEmptyProject, createFloor, preferencesForUnits, type UnitSystem } from '../../core'
import { createSelectionStore, type EditorSession } from '../../bridge'
import { createEditorSession } from '../../session/testing'
import { drawDimension } from './draw-dimension'
import { recordingContext } from './draw-plan-test-fixtures'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import { useAuthoringWithWallRun } from './wall-drawing-test-support'

afterEach(cleanup)

const FLOOR_ID = 'g'

// Each arrow key moves the candidate by one grid step of 100 mm.
const ONE_STEP = { span: 'one step across', keys: ['ArrowRight'] }
const DIAGONAL = { span: 'one step across and one up', keys: ['ArrowRight', 'ArrowUp'] }
// Long enough to be written in meters, and in feet.
const TWELVE_STEPS = { span: 'twelve steps across', keys: Array<string>(12).fill('ArrowRight') }

function sessionIn(units: UnitSystem): EditorSession {
  const project = createEmptyProject({
    name: 'Sample plan',
    units,
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor(FLOOR_ID, { id: FLOOR_ID })]
  return createEditorSession(project)
}

function pressKey(key: string): void {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key }))
  })
}

/** Measures from the first candidate over the arrow keys, and gives what was spoken. */
function measureByKeyboard(session: EditorSession, keys: readonly string[]): string {
  const selection = createSelectionStore()
  const { result } = renderHook(() =>
    useAuthoringWithWallRun({ session, selection, tool: 'dimension', activeFloorId: FLOOR_ID }),
  )
  for (const key of ['Enter', ...keys, 'Enter']) pressKey(key)
  return result.current.announcement
}

/** The texts that the plan paints for the one dimension of the session. */
function planLabels(session: EditorSession, units: UnitSystem): string[] {
  const recorder = recordingContext()
  drawDimension(
    recorder.ctx,
    { node: session.getSceneGraph().dimensions[0]!, selected: false },
    {
      viewport: { scale: 1, offset: { x: 0, y: 0 } },
      palette: DEFAULT_PLAN_PALETTE,
      preferences: preferencesForUnits(units),
    },
  )
  return recorder.texts.map((entry) => entry.text)
}

describe('the spoken length of a dimension measured from the keyboard', () => {
  it.each([
    { units: 'metric' as const, ...ONE_STEP, length: '10.0 cm' },
    { units: 'metric' as const, ...DIAGONAL, length: '14.1 cm' },
    { units: 'imperial' as const, ...ONE_STEP, length: '3 7/8"' },
    { units: 'imperial' as const, ...DIAGONAL, length: '5 5/8"' },
    { units: 'metric' as const, ...TWELVE_STEPS, length: '1.20 m' },
    { units: 'imperial' as const, ...TWELVE_STEPS, length: `3'11 1/4"` },
  ])('is what the plan writes in $units units over $span: $length', ({ units, keys, length }) => {
    const session = sessionIn(units)

    const spoken = measureByKeyboard(session, keys)

    expect(planLabels(session, units)).toContain(length)
    expect(spoken).toBe(`Dimension measured ${length}`)
  })
})
