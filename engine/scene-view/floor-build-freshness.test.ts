import { describe, expect, it } from 'vitest'
import type { ElementSceneNode, SurfaceTreatment } from '../../core'
import type { ElementBuilder } from './element-builder'
import { createElementBuilderRegistry } from './element-builder-registry'
import {
  buildFloorBuild,
  isCachedBuildFresh,
  sharesMaterialLineage,
  type FloorRequest,
} from './floor-build'
import { createFramedSceneReconciler } from './framed-scene-reconciler'
import {
  GROUND_FLOOR_ID,
  UPPER_ELEVATION_MM,
  UPPER_FLOOR_ID,
  floorNode,
  graphOf,
  markerBuilder,
  markerNode,
} from './scene-view-test-support'

const noPaint = (): Record<string, SurfaceTreatment> => ({})

/** A marker builder that records the id of the floor node each time a floor build runs it. */
function recordingBuilder() {
  const { builder } = markerBuilder()
  const builtFloorIds: string[] = []
  const recording: ElementBuilder = {
    ...builder,
    reconcile: (nodes, context, previous) => {
      builtFloorIds.push(context.floor.id)
      return builder.reconcile(nodes, context, previous)
    },
  }
  return { builder: recording, builtFloorIds }
}

describe('the floor build freshness key', () => {
  it('reuses each floor build when the same nodes are reconciled again', () => {
    const { builder, builtFloorIds } = recordingBuilder()
    const reconciler = createFramedSceneReconciler({}, createElementBuilderRegistry([builder]))
    const floors = [floorNode(GROUND_FLOOR_ID, 0), floorNode(UPPER_FLOOR_ID, UPPER_ELEVATION_MM)]
    const elements = {
      marker: [markerNode('a', GROUND_FLOOR_ID), markerNode('b', UPPER_FLOOR_ID)],
    }
    const paint = noPaint()

    reconciler.reconcile(graphOf(floors, { elements }), paint)
    const buildsAfterFirst = builtFloorIds.length
    reconciler.reconcile(graphOf(floors, { elements }), paint)

    expect(buildsAfterFirst).toBeGreaterThan(0)
    expect(builtFloorIds).toHaveLength(buildsAfterFirst)
  })

  it('rebuilds only the floor whose element node changed', () => {
    const { builder, builtFloorIds } = recordingBuilder()
    const reconciler = createFramedSceneReconciler({}, createElementBuilderRegistry([builder]))
    const ground = floorNode(GROUND_FLOOR_ID, 0)
    const upper = floorNode(UPPER_FLOOR_ID, UPPER_ELEVATION_MM)
    const groundMarker = markerNode('a', GROUND_FLOOR_ID)
    const paint = noPaint()

    reconciler.reconcile(
      graphOf([ground, upper], {
        elements: { marker: [groundMarker, markerNode('b', UPPER_FLOOR_ID)] },
      }),
      paint,
    )
    builtFloorIds.length = 0
    reconciler.reconcile(
      graphOf([ground, upper], {
        elements: { marker: [groundMarker, markerNode('b', UPPER_FLOOR_ID)] },
      }),
      paint,
    )

    expect(builtFloorIds).toEqual([upper.id])
  })

  it('treats a build as stale for another list of finish regions, with the same materials', () => {
    const { builder } = recordingBuilder()
    const floor = floorNode(GROUND_FLOOR_ID, 0)
    const request: FloorRequest = {
      floorNode: floor,
      paint: noPaint(),
      images: {},
      readySignature: '',
      elements: [],
      finishRegions: [],
    }
    const cached = buildFloorBuild({
      ...request,
      graph: graphOf([floor]),
      builders: createElementBuilderRegistry([builder]),
      view: {},
      prev: undefined,
      models: { get: () => undefined },
    })
    const changed = { ...request, finishRegions: [] }

    expect(isCachedBuildFresh(cached, request)).toBe(true)
    expect(isCachedBuildFresh(cached, changed)).toBe(false)
    expect(sharesMaterialLineage(cached, changed)).toBe(true)
  })

  it('treats a cached build as fresh only for the same element node objects', () => {
    const { builder } = recordingBuilder()
    const floor = floorNode(GROUND_FLOOR_ID, 0)
    const elements: ElementSceneNode[] = [markerNode('a', GROUND_FLOOR_ID)]
    const request: FloorRequest = {
      floorNode: floor,
      paint: noPaint(),
      images: {},
      readySignature: '',
      elements,
    }
    const cached = buildFloorBuild({
      ...request,
      graph: graphOf([floor], { elements: { marker: elements } }),
      builders: createElementBuilderRegistry([builder]),
      view: {},
      prev: undefined,
      models: { get: () => undefined },
    })

    expect(isCachedBuildFresh(cached, request)).toBe(true)
    expect(isCachedBuildFresh(cached, { ...request, elements: [markerNode('a')] })).toBe(false)
  })
})
