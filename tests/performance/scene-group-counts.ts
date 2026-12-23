// What an edit does to the 3D groups of a framed scene, counted by group kind, for the count gates.

import type { EditorSession } from '../../bridge'
import type { FramedScene } from '../../engine'
import { BUILTIN_ELEMENT_BUILDERS, createSceneView } from '../../engine'
import type { SceneGraph, SurfaceTreatment } from '../../core'

const EMPTY_PAINT: Record<string, SurfaceTreatment> = {}

const GROUP_KINDS = ['floor', 'wallGroup', 'room', 'opening', 'furniture'] as const
type GroupKind = (typeof GROUP_KINDS)[number]
type KindCount = Record<GroupKind, number>

/**
 * What one edit did to the groups of one kind. A rebuilt group has the same element id and is a
 * different object; a removed one has an id that is gone; an added one has a new id.
 */
interface GroupChanges {
  rebuilt: number
  removed: number
  added: number
}
export type EditChanges = Record<GroupKind, GroupChanges>

/** An object of the framed scene, typed through the scene root so this test needs no `three`. */
type SceneObject = Parameters<Parameters<FramedScene['root']['traverse']>[0]>[0]

/** What an element id of the scene graph names: a group of one kind, or a wall mesh. */
type ElementKind = Exclude<GroupKind, 'wallGroup'> | 'wall'

interface TrackedGroup {
  kind: GroupKind
  group: SceneObject
}

/** Every 3D group of a framed scene, keyed by its kind and the element id it carries. */
export type GroupIdentities = Map<string, TrackedGroup>
type GroupEntry = [key: string, tracked: TrackedGroup]

/** The kind of every element id in the scene graph, as the framed scene carries the id. */
function elementKinds(graph: SceneGraph): Map<string, ElementKind> {
  return new Map<string, ElementKind>([
    ...graph.nodes.map((node) => [node.id, 'floor'] as const),
    ...graph.walls.map((node) => [node.id, 'wall'] as const),
    ...graph.rooms.map((node) => [node.id, 'room'] as const),
    ...graph.openings.map((node) => [node.id, 'opening'] as const),
    ...graph.furniture.map((node) => [node.id, 'furniture'] as const),
  ])
}

function entityIdOf(object: SceneObject | null): string | undefined {
  const id: unknown = object?.userData['entityId']
  return typeof id === 'string' ? id : undefined
}

/**
 * The wall group of a floor carries no element id of its own. It is the parent of the wall
 * meshes, and the floor group above it carries the floor id, so it is tracked under that id.
 * The lookup holds while the floor group is the direct parent of the wall group; the test that
 * reads an element id for every group of every kind fails if that stops being so.
 */
function wallGroupEntry(wallMesh: SceneObject): GroupEntry | undefined {
  const group = wallMesh.parent
  const floorId = entityIdOf(group?.parent ?? null)
  if (group === null || floorId === undefined) {
    return undefined
  }
  return [`wallGroup ${floorId}`, { kind: 'wallGroup', group }]
}

/** The topmost object that carries an element id is its group; meshes inside it are skipped. */
function identifyGroups(scene: FramedScene, graph: SceneGraph): GroupIdentities {
  const kinds = elementKinds(graph)
  const identities: GroupIdentities = new Map()
  scene.root.traverse((object) => {
    const id = entityIdOf(object)
    const kind = id === undefined ? undefined : kinds.get(id)
    if (kind === undefined) {
      return
    }
    const entry: GroupEntry | undefined =
      kind === 'wall' ? wallGroupEntry(object) : [`${kind} ${id}`, { kind, group: object }]
    if (entry !== undefined && !identities.has(entry[0])) {
      identities.set(...entry)
    }
  })
  return identities
}

export function countByKind(identities: GroupIdentities): KindCount {
  const counts: KindCount = { floor: 0, wallGroup: 0, room: 0, opening: 0, furniture: 0 }
  for (const { kind } of identities.values()) {
    counts[kind] += 1
  }
  return counts
}

export function noChanges(): EditChanges {
  const none = (): GroupChanges => ({ rebuilt: 0, removed: 0, added: 0 })
  return Object.fromEntries(GROUP_KINDS.map((kind) => [kind, none()])) as EditChanges
}

/** The groups rebuilt, removed, and added by the edit, by kind. */
export function countChanges(before: GroupIdentities, after: GroupIdentities): EditChanges {
  const changes = noChanges()
  for (const [key, { kind, group }] of before) {
    const next = after.get(key)
    if (next === undefined) {
      changes[kind].removed += 1
    } else if (next.group !== group) {
      changes[kind].rebuilt += 1
    }
  }
  for (const [key, { kind }] of after) {
    if (!before.has(key)) {
      changes[kind].added += 1
    }
  }
  return changes
}

export type Reconcile = (session: EditorSession) => GroupIdentities

/** One scene view for the life of the measure, fed the session's graph and paint as live. */
export function updateOneView(): Reconcile {
  const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
  return (session) => {
    const graph = session.getSceneGraph()
    const paint = session.getProject().paint ?? EMPTY_PAINT
    view.update({ graph, paint, edgeOverlay: false, showRoof: true })
    return identifyGroups({ root: view.root, ...view.extent }, graph)
  }
}
