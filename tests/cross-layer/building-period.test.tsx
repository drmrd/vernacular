import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import {
  addPorch,
  createEmptyProject,
  createFloor,
  floorStoryCover,
  porchPlacement,
  UNSET_PERIOD,
  type Point,
  type Porch,
} from '../../core'
import { FRONT_FACE_Y_MM, storyWalls } from '../../core/porch/porch-story-test-support'
import { renderInspectorOn } from '../../editor/shell/inspector-test-support'
import type { EditorSession } from '../../session'

afterEach(cleanup)

const FLOOR_ID = 'g'
const PORCH_FRONT_Y_MM = -2500

/** A rectangle drawn against the front wall. */
const PORCH_CORNERS: Point[] = [
  { x: 1000, y: FRONT_FACE_Y_MM },
  { x: 7000, y: FRONT_FACE_Y_MM },
  { x: 7000, y: PORCH_FRONT_Y_MM },
  { x: 1000, y: PORCH_FRONT_Y_MM },
]

function renderHouseWithNoPeriod(): EditorSession {
  const project = createEmptyProject({
    name: 'Invented house',
    units: 'metric',
    period: UNSET_PERIOD,
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: FLOOR_ID, walls: storyWalls() })]
  return renderInspectorOn(project).session
}

async function choose(control: 'Project period' | 'Floor period', name: string): Promise<void> {
  const select = screen.getByRole('combobox', { name: control })
  const option = within(select).getByRole('option', { name })
  await userEvent.setup().selectOptions(select, option)
}

/** The porch that the Porch tool would place for the drawn rectangle. */
function porchDrawnNext(session: EditorSession): Porch {
  const placement = porchPlacement(session.getProject(), FLOOR_ID, PORCH_CORNERS)
  if (!('porch' in placement)) throw new Error(`no porch: ${placement.refusal}`)
  return placement.porch
}

/** What the period decides about the next porch. A hip roof has an eave on every open edge. */
function porchStyleDrawnNext(session: EditorSession) {
  const porch = porchDrawnNext(session)
  const openEdges = porch.outline.filter((edge) => edge.kind === 'open')
  return {
    supports: porch.supports?.shape,
    pitch: porch.roof?.pitch,
    hipped: openEdges.every((edge) => (edge.roofEdge ?? 'eave') === 'eave'),
  }
}

/** The pitch and overhang of the roofs that the Roof tool would put over the floor. */
function roofsDrawnNext(session: EditorSession) {
  const cover = floorStoryCover(session.getProject(), FLOOR_ID)
  if (!('roofs' in cover)) throw new Error(`no roof: ${cover.refusal}`)
  return cover.roofs.map(({ pitch, overhang }) => ({ pitch, overhang }))
}

describe('the porch and the roof drawn after a period is picked in the inspector', () => {
  it('are those of no period while none is picked', () => {
    const session = renderHouseWithNoPeriod()

    expect(porchStyleDrawnNext(session)).toEqual({ supports: 'square', pitch: 0.2, hipped: false })
    expect(roofsDrawnNext(session)).toEqual([{ pitch: 0.5, overhang: 300 }])
  })

  it('take the project period, and the porch drawn before stays as it was', async () => {
    const session = renderHouseWithNoPeriod()
    const porch = porchDrawnNext(session)
    session.dispatch(addPorch(FLOOR_ID, porch))
    const before = structuredClone(porch)

    await choose('Project period', 'Victorian, c. 1837-1901')

    expect(porchStyleDrawnNext(session)).toEqual({ supports: 'round', pitch: 0.25, hipped: true })
    expect(roofsDrawnNext(session)).toEqual([{ pitch: 0.75, overhang: 400 }])
    expect(session.getProject().floors[0]?.porches).toEqual([before])
  })

  it('take the floor period over that of the project', async () => {
    const session = renderHouseWithNoPeriod()
    await choose('Project period', 'Victorian, c. 1837-1901')

    await choose('Floor period', 'Interwar, c. 1918-1945')

    expect(porchStyleDrawnNext(session)).toMatchObject({ supports: 'square', hipped: true })
    expect(roofsDrawnNext(session)).toEqual([{ pitch: 0.4, overhang: 600 }])
  })

  it('take the project period again once the floor inherits it', async () => {
    const session = renderHouseWithNoPeriod()
    await choose('Project period', 'Victorian, c. 1837-1901')
    await choose('Floor period', 'Interwar, c. 1918-1945')

    await choose('Floor period', 'Inherit (Victorian)')

    expect(porchStyleDrawnNext(session)).toMatchObject({ supports: 'round', hipped: true })
    expect(roofsDrawnNext(session)).toEqual([{ pitch: 0.75, overhang: 400 }])
  })
})
