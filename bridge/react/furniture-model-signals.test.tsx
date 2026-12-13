import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { sceneGraph } from '../../core/scene/scene-node-test-support'
import { Mesh, sceneOnce } from '../../engine/testing'
import { FurnitureModelSignals } from './furniture-model-signals'

beforeEach(() => {
  window.history.replaceState(null, '', '/?e2e')
})

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
})

const emptyScene = () =>
  sceneOnce(
    sceneGraph({
      nodes: [{ id: 'floor:g', kind: 'floor', name: 'G', elevation: 0 }],
      walls: [],
      rooms: [],
      underlays: [],
      openings: [],
      dimensions: [],
      stairs: [],
      furniture: [],
    }),
  ).root

// A furniture object the way the engine builds one once its model is swapped in: named by the
// node id, tagged with the element key as its entity id and with the element itself, and
// holding a mesh.
function sceneWithLoadedFurniture() {
  const root = emptyScene()
  const loaded = new Mesh()
  loaded.name = 'furniture:f1'
  loaded.userData.entityId = 'furniture:f1'
  loaded.userData.element = { kind: 'furniture', id: 'f1' }
  loaded.add(new Mesh())
  root.add(loaded)
  return root
}

describe('FurnitureModelSignals', () => {
  it('flags a loaded furniture piece by its bare id under data-model-loaded', () => {
    const { getByTestId } = render(
      <FurnitureModelSignals root={sceneWithLoadedFurniture()} version={0} />,
    )

    expect(getByTestId('furniture-model-signals').getAttribute('data-model-loaded-f1')).toBe('true')
  })

  it('does not report an object that looks like furniture but carries no element', () => {
    const root = emptyScene()
    const lookalike = new Mesh()
    lookalike.name = 'furniture:f1'
    lookalike.userData.entityId = 'furniture:f1'
    lookalike.add(new Mesh())
    root.add(lookalike)

    const { getByTestId } = render(<FurnitureModelSignals root={root} version={0} />)

    expect(getByTestId('furniture-model-signals').getAttributeNames()).not.toContain(
      'data-model-loaded-f1',
    )
  })
})
