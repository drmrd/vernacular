import { describe, it, expect } from 'vitest'
import { Mesh, PerspectiveCamera, Raycaster, sceneOnce } from '../../engine/testing'
import type { Object3D } from '../../engine/testing'

import {
  CommandRegistry,
  Dispatcher,
  assignSurfaceTreatment,
  builtinSurfacePatterns,
  colorFromHex,
  createEmptyProject,
  createFloor,
  createSceneGraphDeriver,
  decodeDocument,
  encodeDocument,
  getEntry,
  motifUnitSize,
  patternTreatment,
  porchSceneNode,
  registerPaintCommands,
  solidTreatment,
  surfaceKey,
  type ProjectCommandMap,
} from '../../core'
import type { Project, SurfaceRef, SurfaceTreatment } from '../../core'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'
import { createSelectionStore } from '../selection/selection-store'
import { createSurfaceSelectionStore } from '../selection/surface-selection-store'
import { commitSelectionAt } from './scene-selection'
import {
  cameraLooking,
  centerClick,
  pickIn,
  stubCanvas,
  type Spot,
} from './scene-pick-test-support'

// A porch finished the way its finish section does it: clicks in the 3D view choose the surface,
// and the finishes are drawn again from the saved and loaded file.

// The floor is raised so that grade is at zero, where the scene's ground plane lies.
const FLOOR_ELEVATION = -SAMPLE_PORCH_CONTEXT.gradeElevation
const FLOOR_PLAN = {
  id: 'f1',
  elevation: FLOOR_ELEVATION,
  defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
}
const PORCH_ID = samplePorch().id
const NODE = porchSceneNode(samplePorch(), {
  floor: createFloor('Ground', FLOOR_PLAN),
  gradeElevation: 0,
})

const ABOVE_THE_ROOF = 12000
const SOUTH_OF_THE_PORCH = -6000
const SOUTH_SLOPE: Spot = { plan: { x: 3000, y: 200 }, height: ABOVE_THE_ROOF }

const COLUMN_GREEN = '#2f5d50'
const PLANE_RED = '#8c3b2e'

const WHOLE_ROOF: SurfaceRef = { kind: 'porch-roof', porchId: PORCH_ID }
const SOUTH_PLANE: SurfaceRef = { kind: 'porch-roof', porchId: PORCH_ID, edgeId: 'south' }
const EAST_PLANE: SurfaceRef = { kind: 'porch-roof', porchId: PORCH_ID, edgeId: 'east' }
const WEST_PLANE: SurfaceRef = { kind: 'porch-roof', porchId: PORCH_ID, edgeId: 'west' }
const COLUMNS: SurfaceRef = { kind: 'porch-part', porchId: PORCH_ID, part: 'columns' }
const DECK: SurfaceRef = { kind: 'porch-floor', porchId: PORCH_ID }

function cottage(): Project {
  const project = createEmptyProject({
    name: 'Cottage',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const floor = createFloor('Ground', FLOOR_PLAN)
  floor.porches = [samplePorch()]
  project.floors = [floor]
  return project
}

function sceneRootOf(project: Project) {
  const root = sceneOnce(createSceneGraphDeriver()(project), { paint: project.paint }).root
  root.updateMatrixWorld(true)
  return root
}

function selectionStores() {
  return {
    selection: createSelectionStore(),
    surfaceSelection: createSurfaceSelectionStore(),
  }
}

/** Where the eye of a 3D view stands and what it looks at. */
interface Aim {
  eye: Spot
  at: Spot
}

/** Clicks the middle of a 3D view aimed as `aim` says, and returns the paint target. */
function click(project: Project, stores: ReturnType<typeof selectionStores>, { eye, at }: Aim) {
  commitSelectionAt(centerClick(), {
    domElement: stubCanvas(),
    camera: cameraLooking(new PerspectiveCamera(), eye, at),
    raycaster: new Raycaster(),
    pick: pickIn(sceneRootOf(project)),
    ...stores,
  })
  return stores.surfaceSelection.getActiveSurface() as SurfaceRef
}

function clickSouthSlope(project: Project, stores: ReturnType<typeof selectionStores>) {
  return click(project, stores, { eye: SOUTH_SLOPE, at: { plan: SOUTH_SLOPE.plan, height: 0 } })
}

/** Looks level at the first column, from the south and above the railing. */
function clickColumn(project: Project, stores: ReturnType<typeof selectionStores>) {
  const { position, bottom, top } = NODE.columns[0]!
  const height = FLOOR_ELEVATION + (bottom + top) / 2
  const eye: Spot = { plan: { x: position.x, y: SOUTH_OF_THE_PORCH }, height }
  return click(project, stores, { eye, at: { plan: position, height } })
}

function patternOf(id: string): SurfaceTreatment {
  const pattern = getEntry(builtinSurfacePatterns, id)
  if (pattern === undefined) throw new Error(`missing builtin pattern ${id}`)
  return patternTreatment(id, motifUnitSize(pattern.motif), pattern.colors)
}

const solidOf = (hex: string): SurfaceTreatment => solidTreatment(colorFromHex(hex), 'matte')

function finish(project: Project, ref: SurfaceRef, treatment: SurfaceTreatment) {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerPaintCommands(registry)
  new Dispatcher(project, registry).dispatch(assignSurfaceTreatment(ref, treatment))
}

function savedAndLoaded(project: Project): Project {
  const result = decodeDocument(encodeDocument(project, undefined).bytes)
  if (!result.ok) throw new Error(`the saved porch did not load: ${JSON.stringify(result.failure)}`)
  return result.value.project
}

interface DrawnMaterial {
  color: { getHexString(): string }
  userData: { patternId?: string }
}

/** The pattern, or else the color, of every material the built scene puts on each surface. */
function drawnFinishes(project: Project): Map<string, Set<string>> {
  const drawn = new Map<string, Set<string>>()
  sceneRootOf(project).traverse((object: Object3D) => {
    const surface = object.userData.surface as SurfaceRef | undefined
    if (!(object instanceof Mesh) || surface === undefined) return
    const finishes = drawn.get(surfaceKey(surface)) ?? new Set<string>()
    for (const material of [object.material].flat() as unknown as DrawnMaterial[]) {
      finishes.add(material.userData.patternId ?? `#${material.color.getHexString()}`)
    }
    drawn.set(surfaceKey(surface), finishes)
  })
  return drawn
}

const finishOn = (drawn: Map<string, Set<string>>, ref: SurfaceRef) => drawn.get(surfaceKey(ref))

/** A porch with a roofing on its whole roof and a color on its columns, then saved and loaded. */
function roofAndColumnsFinished() {
  const project = cottage()
  const stores = selectionStores()
  const roofTarget = clickSouthSlope(project, stores)
  finish(project, roofTarget, patternOf('wood-shingles'))
  const columnTarget = clickColumn(project, stores)
  finish(project, columnTarget, solidOf(COLUMN_GREEN))
  return { loaded: savedAndLoaded(project), stores, roofTarget, columnTarget }
}

describe('finishing a porch', () => {
  it('draws the roof pattern and the column color again after a save and a reload', () => {
    const { loaded, roofTarget, columnTarget } = roofAndColumnsFinished()

    expect(roofTarget).toStrictEqual(WHOLE_ROOF)
    expect(columnTarget).toStrictEqual(COLUMNS)
    const drawn = drawnFinishes(loaded)
    for (const plane of [SOUTH_PLANE, EAST_PLANE, WEST_PLANE]) {
      expect(finishOn(drawn, plane)).toEqual(new Set(['wood-shingles']))
    }
    expect(finishOn(drawn, COLUMNS)).toEqual(new Set([COLUMN_GREEN]))
    expect(finishOn(drawn, DECK)).toEqual(finishOn(drawnFinishes(cottage()), DECK))
  })

  it('draws one roof plane in its own color after another save and reload', () => {
    const { loaded, stores } = roofAndColumnsFinished()
    clickSouthSlope(loaded, stores)
    const planeTarget = clickSouthSlope(loaded, stores)
    finish(loaded, planeTarget, solidOf(PLANE_RED))

    const drawn = drawnFinishes(savedAndLoaded(loaded))

    expect(planeTarget).toStrictEqual(SOUTH_PLANE)
    expect(finishOn(drawn, SOUTH_PLANE)).toEqual(new Set([PLANE_RED]))
    expect(finishOn(drawn, EAST_PLANE)).toEqual(new Set(['wood-shingles']))
    expect(finishOn(drawn, WEST_PLANE)).toEqual(new Set(['wood-shingles']))
    expect(finishOn(drawn, COLUMNS)).toEqual(new Set([COLUMN_GREEN]))
  })
})
