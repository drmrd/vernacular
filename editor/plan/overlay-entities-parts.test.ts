import { describe, expect, it } from 'vitest'
import {
  BUILTIN_ELEMENT_KINDS,
  DEFAULT_METRIC_PREFERENCES,
  elementKey,
  elementLabels,
} from '../../core'
import { houseFloor, houseProject, southBay } from '../../core/bay/bay-house-test-support'
import { deriveSceneGraph } from '../../core/scene/scene-graph'
import { BUILTIN_ELEMENT_EDITORS } from '../elements/builtin-editors'
import { overlayEntities, type OverlayEntity } from './overlay-entities'

const BAY = { kind: 'bay', id: 'bay-1' }

function entitiesOfHouse(selectedKeys: ReadonlySet<string> = new Set()): OverlayEntity[] {
  const graph = deriveSceneGraph(houseProject(houseFloor([southBay()])))
  return overlayEntities({
    graph,
    kinds: BUILTIN_ELEMENT_KINDS,
    editors: BUILTIN_ELEMENT_EDITORS,
    hiddenNodeIds: new Set(),
    labels: elementLabels(graph, BUILTIN_ELEMENT_KINDS),
    selectedKeys,
    preferences: DEFAULT_METRIC_PREFERENCES,
  })
}

describe('the accessible overlay of a house with a bay', () => {
  it('has one proxy for the bay, named by its number among the bays', () => {
    const proxies = entitiesOfHouse().filter(({ kind }) => kind === 'bay')

    expect(proxies).toHaveLength(1)
    expect(proxies[0]?.element).toEqual(BAY)
    expect(proxies[0]?.label).toMatch(/^Bay window 1/)
  })

  it('has no proxy for a facet or a window of the bay', () => {
    const entities = entitiesOfHouse()

    expect(entities.filter(({ kind }) => kind === 'wall')).toHaveLength(4)
    expect(entities.filter(({ kind }) => kind === 'opening')).toHaveLength(0)
  })

  it('marks the proxy of the bay as selected when the bay is selected', () => {
    const proxies = entitiesOfHouse(new Set([elementKey(BAY)])).filter(({ kind }) => kind === 'bay')

    expect(proxies.map(({ selected }) => selected)).toEqual([true])
  })
})
