import { useState } from 'react'
import { useEditorSession } from '../../../bridge'
import {
  ROOF_KIND_ID,
  elementKey,
  elementLabels,
  type ProjectCommand,
  type Roof,
  type SceneGraph,
} from '../../../core'
import { useElementKinds } from '../../plan/element-kinds-context'
import type { ElementInspectorProps } from '../element-editor'
import { roofChangeSentences } from './roof-change-sentences'

interface RoofPressHost extends Pick<ElementInspectorProps, 'graph' | 'dispatch'> {
  floorId: string
  roof: Roof
}

interface RoofPress {
  press: (command: ProjectCommand) => void
  /** What the last press changed on the other roofs of the floor, until the project changes again. */
  changes: readonly string[]
}

interface ToldChanges {
  graph: SceneGraph
  sentences: readonly string[]
}

const NO_CHANGES: readonly string[] = []

/** Sends the command of a press on the roof and tells which other roofs it changed. */
export function useRoofPress({ floorId, roof, graph, dispatch }: RoofPressHost): RoofPress {
  const session = useEditorSession()
  const kinds = useElementKinds()
  const [told, setTold] = useState<ToldChanges | null>(null)
  const roofsNow = () => session.getProject().floors.find(({ id }) => id === floorId)?.roofs ?? []
  const press = (command: ProjectCommand) => {
    const before = roofsNow()
    dispatch(command)
    const labels = elementLabels(graph, kinds)
    const sentences = roofChangeSentences({
      before,
      after: roofsNow(),
      pressedRoofId: roof.id,
      labelOf: (roofId) => labels.get(elementKey({ kind: ROOF_KIND_ID, id: roofId })) ?? roofId,
      northBearing: session.getProject().site?.northBearing,
    })
    setTold({ graph: session.getSceneGraph(), sentences })
  }
  return { press, changes: told?.graph === graph ? told.sentences : NO_CHANGES }
}
