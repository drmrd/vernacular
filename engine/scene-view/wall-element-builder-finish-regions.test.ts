import { describe, expect, it } from 'vitest'

import { deriveSceneGraph, surfaceKey, type FinishRegion, type Project } from '../../core'
import { bandPart, fromBottom } from '../../core/scene/finish-region-covers-test-support'
import { trianglesOf } from '../scene/outdoor-wall-faces-test-support'
import { RecordingProvider } from '../scene/recording-provider-test-support'
import { wainscotHouse } from '../scene/region-wall-sections-test-support'
import type { FloorBuildContext } from './element-builder'
import { floorContext, nodesOfKinds } from './element-builder-test-support'
import { wallBuilder } from './wall-element-builder'

/** The walls of the house with a wainscot, built with one list of regions and then another. */
function wainscotBuilder() {
  const { project, region } = wainscotHouse()
  const graph = deriveSceneGraph(project)
  const materials = new RecordingProvider()
  const contextWith = (finishRegions: Project['finishRegions']) => {
    const context: FloorBuildContext = {
      ...floorContext(materials),
      floor: graph.nodes.find(({ kind }) => kind === 'floor')!,
      paint: project.paint,
      planGeometry: graph.planGeometry![0],
      nodesOf: nodesOfKinds({ wall: graph.walls, opening: graph.openings }),
      finishRegions,
    }
    return context
  }
  const stored = project.finishRegions![0]!
  const build = (regions: Project['finishRegions'], previous?: ReturnType<typeof first>) =>
    wallBuilder.reconcile(graph.walls, contextWith(regions), previous)
  const first = () => wallBuilder.reconcile(graph.walls, contextWith([stored]), undefined)
  const drawsBand = (built: ReturnType<typeof first>) =>
    trianglesOf(built.group).some(({ material }) => material.endsWith(surfaceKey(region)))
  return { stored, build, first, drawsBand }
}

const raised = (region: FinishRegion): FinishRegion[] => [
  { ...region, parts: [bandPart({ top: fromBottom(1000) })] },
]

describe('the wall builder with finish regions', () => {
  it('returns the earlier build for an equal list of regions', () => {
    const { stored, build, first, drawsBand } = wainscotBuilder()
    const built = first()
    expect(drawsBand(built)).toBe(true)

    expect(build([structuredClone(stored)], built)).toBe(built)
  })

  it('builds the walls again for a changed region', () => {
    const { stored, build, first } = wainscotBuilder()
    const built = first()

    expect(build(raised(stored), built)).not.toBe(built)
  })

  it('builds the walls again, without the band, once the region is gone', () => {
    const { build, first, drawsBand } = wainscotBuilder()
    const built = first()

    const rebuilt = build([], built)

    expect(rebuilt).not.toBe(built)
    expect(drawsBand(rebuilt)).toBe(false)
  })
})
