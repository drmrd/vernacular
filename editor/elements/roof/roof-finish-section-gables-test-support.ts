import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createElement } from 'react'
import { vi } from 'vitest'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
  type SurfaceSelectionStore,
} from '../../../bridge'
import {
  DEFAULT_METRIC_PREFERENCES,
  createFloor,
  roofSceneNode,
  storyExteriorRef,
  surfaceKey,
  type GableWallNode,
  type ProjectCommand,
  type Roof,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../../core'
import { GABLE_KINDS, sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { createEditorSession } from '../../../session/testing'
import { paintOf } from '../../paint/cladding-values-fixtures-test-support'
import {
  GRASS,
  newHouseProject,
  withInstalledTextures,
} from '../../paint/texture-picker-test-support'
import { FollowsOwner } from '../../plan/follows-owner-test-support'
import type { RoofFinishParts } from './roof-finish-options'
import { RoofFinishSection } from './roof-finish-section'

const FLOOR_ID = 'f1'
const FLOOR = createFloor('Ground', { id: FLOOR_ID, elevation: 0, defaultCeilingHeight: 2700 })

/** A gable roof with gable ends to the east and to the west. */
export const ROOF = sampleRoof(GABLE_KINDS)

export function gableSide(edgeId: string, side: 'outside' | 'inside'): SurfaceRef {
  return { kind: 'gable-wall', roofId: ROOF.id, edgeId, side }
}

export const EAST_OUTSIDE = gableSide('east', 'outside')
export const EAST_INSIDE = gableSide('east', 'inside')
export const WEST_INSIDE = gableSide('west', 'inside')
export const TRIM: SurfaceRef = { kind: 'roof-trim', roofId: ROOF.id }
export const STORY = storyExteriorRef(FLOOR_ID)

export function gableWallsOf(roof: Roof): readonly GableWallNode[] {
  return roofSceneNode(roof, FLOOR).gableWalls
}

export function eastGableWall(): GableWallNode {
  const wall = gableWallsOf(ROOF).find((candidate) => candidate.edgeId === 'east')
  if (wall === undefined) throw new Error('the sample gable roof has no east gable wall')
  return wall
}

/** The gable walls of the roof and a trim, on a site with no north bearing. */
export function partsOf(roof: Roof, changes: Partial<RoofFinishParts> = {}): RoofFinishParts {
  return {
    gableWalls: gableWallsOf(roof),
    hasTrim: true,
    northBearing: undefined,
    preferences: DEFAULT_METRIC_PREFERENCES,
    ...changes,
  }
}

interface GableSetup {
  roof?: Roof
  /** Null leaves the prop out. */
  parts?: RoofFinishParts | null
  active?: SurfaceRef
  paint?: [SurfaceRef, SurfaceTreatment][]
}

interface GableSection {
  store: SurfaceSelectionStore
  dispatch: ReturnType<typeof vi.fn<(command: ProjectCommand) => void>>
  entry: (ref: SurfaceRef) => SurfaceTreatment | undefined
}

/** The finish section over a live session that holds `paint`, with the grass image installed. */
export function renderGables(setup: GableSetup = {}): GableSection {
  const { roof = ROOF, parts = partsOf(roof), active, paint = [] } = setup
  const project = newHouseProject()
  project.floors = [{ ...structuredClone(FLOOR), roofs: [roof] }]
  project.paint = paintOf(...paint)
  const session = createEditorSession(project)
  const store = createSurfaceSelectionStore()
  if (active !== undefined) store.select(active)
  const dispatch = vi.fn<(command: ProjectCommand) => void>((command) => {
    session.dispatch(command)
  })
  const entry = (ref: SurfaceRef) => session.getProject().paint?.[surfaceKey(ref)]
  const paintText = () => JSON.stringify(session.getProject().paint)
  const section = () =>
    createElement(RoofFinishSection, {
      roof,
      treatmentFor: entry,
      recent: [],
      dispatch,
      ...(parts !== null && { parts }),
    })
  const followed = createElement(FollowsOwner, {
    owner: { subscribe: session.subscribe, current: paintText },
    field: section,
  })
  const selected = createElement(SurfaceSelectionProvider, { store, children: followed })
  const tree = createElement(EditorSessionProvider, { session, children: selected })
  render(withInstalledTextures([GRASS], tree))
  return { store, dispatch, entry }
}

function buttonsOf(group: string): HTMLElement[] {
  return within(screen.getByRole('group', { name: group })).getAllByRole('button')
}

export function sideLabels(): (string | null)[] {
  return buttonsOf('Gable side').map((button) => button.textContent)
}

export function pressedSides(): (string | null)[] {
  return buttonsOf('Gable side')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent)
}

export async function press(name: string): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name }))
}

export async function choose(radio: string): Promise<void> {
  await userEvent.click(screen.getByRole('radio', { name: radio }))
}
