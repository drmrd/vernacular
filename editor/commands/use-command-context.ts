import {
  useActiveFloorId,
  useCatalogNames,
  useEditorSession,
  useSceneGraph,
  useSelection,
} from '../../bridge'
import { elementLabels } from '../../core'
import { useElementKinds } from '../plan/element-kinds-context'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { useArmedToolKeepsSelection } from '../tools/use-armed-tool-keeps-selection'
import type { CommandContext } from './command'
import { deletedSentence } from './deleted-sentence'

/** The context a command runs against, read from the editor hooks. */
export function useCommandContext(openPalette: () => void): CommandContext {
  const session = useEditorSession()
  const selection = useSelection()
  const activeFloorId = useActiveFloorId()
  const graph = useSceneGraph()
  const kinds = useElementKinds()
  const armedToolKeepsSelection = useArmedToolKeepsSelection()
  const assetNames = useCatalogNames()
  const { show } = useToolFeedback()
  return {
    session,
    selection,
    graph,
    kinds,
    activeFloorId,
    armedToolKeepsSelection,
    openPalette,
    // Labeled only on a delete, from the graph that still holds the deleted elements.
    announceDeleted: (elements) => {
      const labels = elementLabels(graph, kinds, { assetNames })
      show({ announcement: deletedSentence(elements, labels) })
    },
  }
}
