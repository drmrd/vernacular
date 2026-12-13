import * as THREE from 'three'

import { elementKey, type ElementSceneNode } from '../../core'
import type { MaterialProvider } from '../materials/material-provider'
import type { ElementBuilder, FloorBuildContext, KindBuild } from './element-builder'

export interface PerNodeBuilderSpec<Node extends ElementSceneNode> {
  kind: string
  build(node: Node, context: FloorBuildContext): THREE.Object3D
  /**
   * Whether the object built for `previous` still stands for `next`, asked only
   * when they are different node objects. It must compare every node field that
   * `build` and `top` read. State outside the node, such as a model lookup,
   * belongs in `stamp`. Without it, only the same node object stands.
   */
  same?(previous: Node, next: Node, context: FloorBuildContext): boolean
  /**
   * A value for the build state that `build` reads from outside the node, such as
   * a model that finishes loading. An object is reused only while its stamp
   * stays `Object.is`-equal to the stamp taken when it was built, even for the
   * same node object. Without it, every stamp is undefined and so equal.
   */
  stamp?(node: Node, context: FloorBuildContext): unknown
  top?(node: Node): number
  /** The node's highest point with its ROOF_COVER objects left out, for a kind that builds them. */
  uncoveredTop?(node: Node): number
}

interface BuiltNode<Node> {
  node: Node
  object: THREE.Object3D
  stamp: unknown
}

interface BuildRecord<Node> {
  materials: MaterialProvider
  entries: readonly BuiltNode<Node>[]
}

function buildNode<Node extends ElementSceneNode>(
  spec: PerNodeBuilderSpec<Node>,
  node: Node,
  context: FloorBuildContext,
): THREE.Object3D {
  const object = spec.build(node, context)
  object.userData.element = node.element
  object.userData.entityId ??= elementKey(node.element)
  return object
}

interface Matched<Node> {
  entries: BuiltNode<Node>[]
  reused: ReadonlySet<BuiltNode<Node>>
}

function matchNodes<Node extends ElementSceneNode>(
  spec: PerNodeBuilderSpec<Node>,
  nodes: readonly Node[],
  { context, reusable }: { context: FloorBuildContext; reusable: readonly BuiltNode<Node>[] },
): Matched<Node> {
  const previousById = new Map(reusable.map((entry) => [entry.node.id, entry]))
  const reused = new Set<BuiltNode<Node>>()
  const entries = nodes.map((node): BuiltNode<Node> => {
    const earlier = previousById.get(node.id)
    const stamp = spec.stamp?.(node, context)
    const standsFor =
      earlier && (earlier.node === node || spec.same?.(earlier.node, node, context) === true)
    if (standsFor && Object.is(earlier.stamp, stamp)) {
      reused.add(earlier)
      return { node, object: earlier.object, stamp }
    }
    return { node, object: buildNode(spec, node, context), stamp }
  })
  return { entries, reused }
}

function isUnchanged<Node>(
  matched: Matched<Node>,
  previousEntries: readonly BuiltNode<Node>[],
  retired: readonly THREE.Object3D[],
): boolean {
  const { entries, reused } = matched
  return (
    retired.length === 0 &&
    reused.size === entries.length &&
    entries.every((entry, index) => entry.object === previousEntries[index]?.object)
  )
}

/** The kind build's cover-free top, for a spec that reports one. */
function uncoveredTopOf<Node extends ElementSceneNode>(
  spec: PerNodeBuilderSpec<Node>,
  nodes: readonly Node[],
): Pick<KindBuild, 'uncoveredTop'> {
  const topOf = spec.uncoveredTop
  if (topOf === undefined) return {}
  return { uncoveredTop: nodes.reduce((highest, node) => Math.max(highest, topOf(node)), 0) }
}

export function perNodeBuilder<Node extends ElementSceneNode>(
  spec: PerNodeBuilderSpec<Node>,
): ElementBuilder<Node> {
  const records = new WeakMap<KindBuild, BuildRecord<Node>>()

  return {
    kind: spec.kind,
    reconcile(nodes, context, previous) {
      const record = previous && records.get(previous)
      const previousEntries = record ? record.entries : []
      const reusable = record?.materials === context.materials ? previousEntries : []
      const matched = matchNodes(spec, nodes, { context, reusable })
      const retired = previousEntries
        .filter((entry) => !matched.reused.has(entry))
        .map((entry) => entry.object)
      if (previous && isUnchanged(matched, previousEntries, retired)) return previous
      const group = new THREE.Group()
      for (const entry of matched.entries) group.add(entry.object)
      const top = nodes.reduce((highest, node) => Math.max(highest, spec.top?.(node) ?? 0), 0)
      const result: KindBuild = { group, retired, top, ...uncoveredTopOf(spec, nodes) }
      records.set(result, { materials: context.materials, entries: matched.entries })
      return result
    },
  }
}
