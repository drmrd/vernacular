import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { EditorSession } from '../../../bridge'
import { solidTreatment, type Porch, type SurfaceTreatment } from '../../../core'
import {
  PORCH_GUTTER,
  withPorchGutters,
} from '../../../core/porch/porch-gutter-samples-test-support'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { distinctSwatches } from '../chimney/chimney-inspector-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { porchEditor } from './porch-editor'
import { partButton, planeButton, planeLabels, swatch } from './porch-finish-section-test-support'
import {
  GRADE_WITH_RISERS_MM,
  PORCH_FLOOR_ID,
  PORCH_REF,
  projectWithPorches,
  storedPorch,
} from './porch-inspector-test-support'
import { roofFormButton } from './porch-roof-controls-test-support'

afterEach(cleanup)

const [CHOSEN] = distinctSwatches()
const SOUTH_PLANE = 'porch-roof:porch-sample:south'
const MANSARD_ROOF = {
  pitch: 2,
  overhang: 100,
  profile: { breaks: [{ height: 600, pitchAbove: 0.25 }] },
}

function gutteredPorch(changes: Partial<Porch> = {}): Porch {
  return withPorchGutters(samplePorch(changes), {
    south: PORCH_GUTTER,
    east: PORCH_GUTTER,
    west: PORCH_GUTTER,
  })
}

function paintOn(key: string): Record<string, SurfaceTreatment> {
  return { [key]: solidTreatment(CHOSEN.color, 'matte') }
}

/** The inspector of the porch in a project with this paint, with its roof chosen to finish. */
async function renderPaintedRoof(porch: Porch, paint: Record<string, SurfaceTreatment>) {
  const { session } = renderElementInspector(porchEditor, {
    project: {
      ...projectWithPorches([porch], { gradeElevation: GRADE_WITH_RISERS_MM }),
      paint: structuredClone(paint),
    },
    element: PORCH_REF,
    activeFloorId: PORCH_FLOOR_ID,
  })
  await userEvent.click(partButton('Roof'))
  return session
}

function edgesWithGutters(session: EditorSession): string[] {
  const outline = storedPorch(session)?.outline ?? []
  return outline.filter((edge) => edge.gutter !== undefined).map((edge) => edge.id)
}

/** The planes that show the chosen color, by name, each pressed in turn. */
async function planesInTheChosenColor(): Promise<(string | null)[]> {
  const shown: (string | null)[] = []
  for (const label of planeLabels()) {
    await userEvent.click(planeButton(label ?? ''))
    if (swatch(CHOSEN).getAttribute('aria-pressed') === 'true') shown.push(label)
  }
  return shown
}

describe('a new roof form on a porch with box gutters and a finish on one roof plane', () => {
  it('takes the gutter off the new gable, and no other plane shows the finish of the lost one', async () => {
    const porch = gutteredPorch()
    const session = await renderPaintedRoof(porch, paintOn(SOUTH_PLANE))
    expect(await planesInTheChosenColor()).toEqual(['South plane'])

    await userEvent.click(roofFormButton('Gable'))
    await userEvent.click(partButton('Roof'))

    expect(edgesWithGutters(session)).toEqual(['east', 'west'])
    expect(planeLabels()).toEqual(['Whole roof', 'East plane', 'West plane'])
    expect(await planesInTheChosenColor()).toEqual([])
    expect(screen.getByText('Finish')).toBeInTheDocument()
    expect(session.getProject().paint).toEqual(paintOn(SOUTH_PLANE))

    act(() => session.undo())

    expect(storedPorch(session)).toStrictEqual(porch)
    expect(await planesInTheChosenColor()).toEqual(['South plane'])
  })

  it('keeps every gutter from a mansard to a hip, whose planes do not show an upper finish', async () => {
    const session = await renderPaintedRoof(
      gutteredPorch({ roof: MANSARD_ROOF }),
      paintOn(`${SOUTH_PLANE}:upper-1`),
    )
    expect(await planesInTheChosenColor()).toEqual(['South plane (upper)'])

    await userEvent.click(roofFormButton('Hip'))
    await userEvent.click(partButton('Roof'))

    expect(edgesWithGutters(session)).toEqual(['south', 'east', 'west'])
    expect(planeLabels()).toEqual(['Whole roof', 'South plane', 'East plane', 'West plane'])
    expect(await planesInTheChosenColor()).toEqual([])
  })
})
