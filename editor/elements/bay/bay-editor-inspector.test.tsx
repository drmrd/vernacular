import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { BAY_KIND_ID } from '../../../core'
import { houseFloor, houseProject, southBay } from '../../../core/bay/bay-house-test-support'
import { bayNodesOf } from '../../../core/scene/bay-scene-node-test-support'
import { deriveSceneGraph } from '../../../core/scene/scene-graph'
import { bayEditor } from './bay-editor'

afterEach(cleanup)

describe('the inspector of the bay editor', () => {
  it('fills the panel body with nothing and raises no error for the sample bay', () => {
    const project = houseProject(houseFloor([southBay()]))
    const Inspector = bayEditor.Inspector

    const { container } = render(
      <Inspector
        element={{ kind: BAY_KIND_ID, id: 'bay-1' }}
        nodes={bayNodesOf(project)}
        project={project}
        graph={deriveSceneGraph(project)}
        activeFloorId="ground"
        dispatch={() => undefined}
      />,
    )

    expect(container).toBeEmptyDOMElement()
  })
})
