import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  BUILTIN_ELEMENT_KINDS,
  CommandRegistry,
  Dispatcher,
  clearSiteGradeElevation,
  createChimney,
  createEmptyProject,
  createFloor,
  createSceneGraphDeriver,
  floorIdOf,
  porchFlights,
  porchLevels,
  registerAllProjectCommands,
  setSiteGradeElevation,
  type ChimneySceneNode,
  type PorchSceneNode,
  type Project,
  type SceneGraph,
  type ProjectCommandMap,
} from '../../core'
import { samplePorch } from '../../core/porch/porch-samples-test-support'
import { sceneGraphForBuilding } from '../../bridge/react/view-scene-graph'
import { isGroundPlane } from '../../engine'
import { InMemoryDirectory } from '../../storage/fs/in-memory-directory'
import { DocumentStore } from '../../storage/documents/document-store'
import { readProject } from '../../storage/documents/document-store-test-kit'
import { FolderFiles } from '../../storage/project-files/folder-files'
import { shownView, showOn } from './roof-and-chimney-in-the-scene-test-support'

const PROJECT_ID = 'house'
const FLOOR_ID = 'ground'
const CELLAR_ID = 'cellar'
const CELLAR_ELEVATION_MM = -500
const BELOW_FLOOR_ZERO_MM = -900

function house(): Project {
  const porch = samplePorch({ deckDrop: 0 })
  return {
    ...createEmptyProject({
      name: 'House',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    }),
    floors: [{ ...createFloor('Ground', { id: FLOOR_ID, elevation: 0 }), porches: [porch] }],
    chimneys: [
      createChimney({ id: 'stack', position: { x: 8000, y: 3000 }, baseFloorId: FLOOR_ID }),
    ],
  }
}

function groundPlaneHeightOf(root: THREE.Object3D): number {
  const plane = root.children.find(isGroundPlane)
  if (plane === undefined) throw new Error('expected a ground plane')
  return plane.getWorldPosition(new THREE.Vector3()).y
}

function frontFlightOf(project: Project, graph: SceneGraph) {
  const floor = project.floors[0]!
  const porch = floor.porches![0]!
  const levels = porchLevels(porch, { floor, gradeElevation: graph.gradeElevation! })
  return porchFlights(porch, levels)[0]!
}

function chimneyBottomOf(graph: SceneGraph): number {
  const [node] = graph.elements.chimney as ChimneySceneNode[]
  return node!.bottom
}

function porchOf(graph: SceneGraph): PorchSceneNode {
  const [node] = graph.elements.porch as PorchSceneNode[]
  return node!
}

function houseWithCellar(): Project {
  const project = house()
  const cellar = createFloor('Cellar', { id: CELLAR_ID, elevation: CELLAR_ELEVATION_MM })
  return { ...project, floors: [cellar, ...project.floors] }
}

function floorsInWholeBuildingView(graph: SceneGraph): string[] {
  return sceneGraphForBuilding(graph, { includeUnderground: false }).nodes.map(floorIdOf)
}

describe('the readers of the site ground level', () => {
  it('moves the ground plane, the porch steps, and the chimney base with the ground level commands', () => {
    const project = house()
    const dispatcher = new Dispatcher(
      project,
      registerAllProjectCommands(
        new CommandRegistry<Project, ProjectCommandMap>(),
        BUILTIN_ELEMENT_KINDS,
      ),
    )
    const { derive } = createSceneGraphDeriver()
    const view = shownView(derive(project))
    const firstGraph = derive(project)

    dispatcher.dispatch(setSiteGradeElevation(BELOW_FLOOR_ZERO_MM))
    const loweredGraph = derive(project)
    showOn(view, loweredGraph)

    expect(loweredGraph.gradeElevation).toBe(BELOW_FLOOR_ZERO_MM)
    expect(groundPlaneHeightOf(view.root)).toBeCloseTo(BELOW_FLOOR_ZERO_MM)
    expect(frontFlightOf(project, firstGraph).riserCount).toBe(0)
    expect(frontFlightOf(project, loweredGraph).riserCount).toBeGreaterThan(0)
    expect(porchOf(firstGraph).aprons).toHaveLength(0)
    expect(porchOf(firstGraph).piers).toHaveLength(0)
    expect(porchOf(loweredGraph).aprons.length).toBeGreaterThan(0)
    expect(porchOf(loweredGraph).piers.length).toBeGreaterThan(0)
    expect(chimneyBottomOf(loweredGraph)).toBe(BELOW_FLOOR_ZERO_MM)

    dispatcher.dispatch(clearSiteGradeElevation())
    const clearedGraph = derive(project)
    showOn(view, clearedGraph)

    expect(clearedGraph.gradeElevation).toBe(0)
    expect(groundPlaneHeightOf(view.root)).toBeCloseTo(0)
    expect(frontFlightOf(project, clearedGraph).riserCount).toBe(0)
    expect(porchOf(clearedGraph).aprons).toHaveLength(0)
    expect(porchOf(clearedGraph).piers).toHaveLength(0)
    expect(chimneyBottomOf(clearedGraph)).toBe(0)
  })

  it('shows a floor in the whole-building view once the ground level drops below it', () => {
    const project = houseWithCellar()
    const dispatcher = new Dispatcher(
      project,
      registerAllProjectCommands(
        new CommandRegistry<Project, ProjectCommandMap>(),
        BUILTIN_ELEMENT_KINDS,
      ),
    )
    const { derive } = createSceneGraphDeriver()
    const hiddenAtFloorZero = floorsInWholeBuildingView(derive(project))

    dispatcher.dispatch(setSiteGradeElevation(BELOW_FLOOR_ZERO_MM))
    const shownBelowFloorZero = floorsInWholeBuildingView(derive(project))

    dispatcher.dispatch(clearSiteGradeElevation())
    const hiddenAgain = floorsInWholeBuildingView(derive(project))

    expect(hiddenAtFloorZero).toEqual([FLOOR_ID])
    expect(shownBelowFloorZero).toEqual([CELLAR_ID, FLOOR_ID])
    expect(hiddenAgain).toEqual([FLOOR_ID])
  })

  it('gives back the graph of the first project after one undo of the set command', () => {
    const project = house()
    const dispatcher = new Dispatcher(
      project,
      registerAllProjectCommands(
        new CommandRegistry<Project, ProjectCommandMap>(),
        BUILTIN_ELEMENT_KINDS,
      ),
    )
    const { derive } = createSceneGraphDeriver()
    const firstGraph = derive(project)

    dispatcher.dispatch(setSiteGradeElevation(BELOW_FLOOR_ZERO_MM))
    derive(project)
    dispatcher.undo()

    expect(derive(project)).toEqual(firstGraph)
  })

  it('reads the ground level back after a save and reopen, and reads none after a clear', async () => {
    const directory = new InMemoryDirectory()
    const store = new DocumentStore(new FolderFiles(PROJECT_ID, directory, { durable: true }))
    const project = house()
    const dispatcher = new Dispatcher(
      project,
      registerAllProjectCommands(
        new CommandRegistry<Project, ProjectCommandMap>(),
        BUILTIN_ELEMENT_KINDS,
      ),
    )

    dispatcher.dispatch(setSiteGradeElevation(BELOW_FLOOR_ZERO_MM))
    await store.save(PROJECT_ID, project)
    const afterSet = await readProject(store, PROJECT_ID)

    dispatcher.dispatch(clearSiteGradeElevation())
    await store.save(PROJECT_ID, project)
    const afterClear = await readProject(store, PROJECT_ID)

    expect(afterSet.site?.gradeElevation).toBe(BELOW_FLOOR_ZERO_MM)
    expect(afterClear.site).toBeDefined()
    expect(afterClear.site).not.toHaveProperty('gradeElevation')
  })
})
