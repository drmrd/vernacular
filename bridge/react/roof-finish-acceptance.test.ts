import { describe, it, expect } from 'vitest'
import { Mesh, PerspectiveCamera, Raycaster, sceneOnce } from '../../engine/testing'
import type { Object3D } from '../../engine/testing'

import {
  CommandRegistry,
  Dispatcher,
  assignSurfaceTreatment,
  builtinSurfacePatterns,
  createEmptyProject,
  createFloor,
  createSceneGraphDeriver,
  decodeDocument,
  encodeDocument,
  getEntry,
  motifUnitSize,
  patternTreatment,
  planToWorld,
  registerPaintCommands,
  surfaceKey,
  type ProjectCommandMap,
} from '../../core'
import type { Project, SurfaceRef, SurfaceTreatment } from '../../core'
import { GABLE_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { createSelectionStore } from '../selection/selection-store'
import { createSurfaceSelectionStore } from '../selection/surface-selection-store'
import { commitSelectionAt } from './scene-selection'
import { centerClick, pickIn, stubCanvas } from './scene-pick-test-support'

// A roof finished the way the roof finish section does it: a click targets the whole roof, a
// second click on the selected roof targets one plane, and the finishes survive a save and load.

const ROOF_ID = 'roof-cottage'
const SOUTH_SLOPE = { x: 5000, y: 1000 }
const OVERHEAD = 12000
const WOOD_SHINGLE_EXPOSURE_MM = 140
const SLATE_EXPOSURE_MM = 200
const PLANE_EDGE = 'south'

function cottage(): Project {
  const project = createEmptyProject({
    name: 'Cottage',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const floor = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2700 })
  floor.roofs = [sampleRoof(GABLE_KINDS, { id: ROOF_ID })]
  project.floors = [floor]
  return project
}

function patternOf(id: string): SurfaceTreatment {
  const pattern = getEntry(builtinSurfacePatterns, id)
  if (pattern === undefined) throw new Error(`missing builtin pattern ${id}`)
  return patternTreatment(id, motifUnitSize(pattern.motif), pattern.colors)
}

/** Clicks the south slope as the 3D view does, looking straight down at it. */
function clickSouthSlope(project: Project, selection: ReturnType<typeof createSelectionStore>) {
  const graph = createSceneGraphDeriver().derive(project)
  const root = sceneOnce(graph).root
  root.updateMatrixWorld(true)
  const surfaceSelection = createSurfaceSelectionStore()
  const eye = planToWorld(SOUTH_SLOPE, OVERHEAD)
  const target = planToWorld(SOUTH_SLOPE, 0)
  const camera = new PerspectiveCamera(50, 1, 1, 100000)
  camera.position.set(eye.x, eye.y, eye.z)
  camera.lookAt(target.x, target.y, target.z)
  camera.updateMatrixWorld(true)
  commitSelectionAt(centerClick(), {
    domElement: stubCanvas(),
    camera,
    raycaster: new Raycaster(),
    pick: pickIn(root),
    selection,
    surfaceSelection,
  })
  return surfaceSelection.getActiveSurface() as SurfaceRef
}

function finish(project: Project, ref: SurfaceRef, treatment: SurfaceTreatment) {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerPaintCommands(registry)
  new Dispatcher(project, registry).dispatch(assignSurfaceTreatment(ref, treatment))
}

function savedAndLoaded(project: Project): Project {
  const result = decodeDocument(encodeDocument(project, undefined).bytes)
  if (!result.ok) throw new Error(`the saved roof did not load: ${JSON.stringify(result.failure)}`)
  return result.value.project
}

function planePatterns(project: Project): Map<string, unknown> {
  const root = sceneOnce(createSceneGraphDeriver().derive(project), { paint: project.paint }).root
  const patterns = new Map<string, unknown>()
  root.traverse((object: Object3D) => {
    const surface = object.userData.surface as SurfaceRef | undefined
    if (!(object instanceof Mesh) || surface?.kind !== 'roof-plane') return
    patterns.set(
      surfaceKey(surface),
      (object.material as { userData: { patternId?: string } }).userData.patternId,
    )
  })
  return patterns
}

describe('finishing a roof', () => {
  it('keeps the roof finish and a plane override through save, load, and rebuild', () => {
    const project = cottage()
    const selection = createSelectionStore()
    const wholeRoof = clickSouthSlope(project, selection)
    finish(project, wholeRoof, patternOf('wood-shingles'))
    const plane = clickSouthSlope(project, selection)
    finish(project, plane, patternOf('slate'))

    const loaded = savedAndLoaded(project)

    expect(wholeRoof).toStrictEqual({ kind: 'roof-plane', roofId: ROOF_ID })
    expect(plane).toStrictEqual({ kind: 'roof-plane', roofId: ROOF_ID, edgeId: PLANE_EDGE })
    expect(loaded.paint?.[surfaceKey(wholeRoof)]).toEqual(patternOf('wood-shingles'))
    expect(loaded.paint?.[surfaceKey(plane)]).toEqual(patternOf('slate'))
    const patterns = planePatterns(loaded)
    expect(patterns.get(surfaceKey(plane))).toBe('slate')
    expect(patterns.get(surfaceKey({ kind: 'roof-plane', roofId: ROOF_ID, edgeId: 'north' }))).toBe(
      'wood-shingles',
    )
  })

  it('draws each roofing pattern at the unit size of its motif', () => {
    const project = cottage()
    const selection = createSelectionStore()
    finish(project, clickSouthSlope(project, selection), patternOf('wood-shingles'))
    finish(project, clickSouthSlope(project, selection), patternOf('slate'))

    const loaded = savedAndLoaded(project)

    const scales = Object.values(loaded.paint ?? {}).map(
      (entry) => entry.kind === 'pattern' && entry.scale,
    )
    expect(scales).toEqual([WOOD_SHINGLE_EXPOSURE_MM, SLATE_EXPOSURE_MM])
  })
})
