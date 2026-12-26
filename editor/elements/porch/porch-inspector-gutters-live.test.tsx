import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Porch, RoofGutter } from '../../../core'
import {
  PORCH_GUTTER,
  withPorchGutters,
} from '../../../core/porch/porch-gutter-samples-test-support'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { installFakeClock } from '../../plan/live-field-test-support'
import { press, sceneNodesFor, sceneNodesOf, typeAndPause } from '../live-inspector-test-support'
import { onEveryOpenSide } from './porch-gutter-inspector-test-support'
import { porchWithOneValueApplied, type LivePorchField } from './porch-inspector-live-test-support'
import { GRADE_WITH_RISERS_MM, PORCH_REF, projectWithPorches } from './porch-inspector-test-support'

installFakeClock()

function withEveryGutter(porch: Porch, change: Partial<RoofGutter> = {}): Porch {
  return withPorchGutters(porch, onEveryOpenSide({ ...PORCH_GUTTER, ...change }))
}

const gutteredPorch = () => withEveryGutter(samplePorch())

const LIVE_FIELDS: LivePorchField[] = [
  {
    label: 'Gutter width',
    text: '0.25',
    changed: (porch) => withEveryGutter(porch, { width: 250 }),
    next: '0.28',
  },
  {
    label: 'Gutter depth',
    text: '0.15',
    changed: (porch) => withEveryGutter(porch, { depth: 150 }),
    next: '0.08',
  },
]

function sceneNodesWith(porch: Porch) {
  const project = projectWithPorches([porch], { gradeElevation: GRADE_WITH_RISERS_MM })
  return sceneNodesFor(project, PORCH_REF)
}

describe('the shared gutter sizes of the porch inspector while they are typed', () => {
  it.each(LIVE_FIELDS)(
    'show the typed $label in the plan and the scene after the pause, before it is committed',
    async (field) => {
      const { session, committed } = await porchWithOneValueApplied(gutteredPorch, field)

      const typed = sceneNodesWith(field.changed(gutteredPorch()))
      expect(typed).not.toStrictEqual(sceneNodesWith(gutteredPorch()))
      expect(sceneNodesOf(session, PORCH_REF)).toStrictEqual(typed)
      expect(committed()).toStrictEqual(gutteredPorch())
    },
  )

  it.each(LIVE_FIELDS)(
    'record the values typed into $label as one undo step at Enter',
    async (field) => {
      const { session, input, shown, committed } = await porchWithOneValueApplied(
        gutteredPorch,
        field,
      )
      await typeAndPause(input, field.next)

      await press('{Enter}')

      expect(committed()).toStrictEqual(shown())
      expect(committed()).not.toStrictEqual(field.changed(gutteredPorch()))
      act(() => session.undo())
      expect(committed()).toStrictEqual(gutteredPorch())
      expect(session.canUndo()).toBe(false)
    },
  )
})
