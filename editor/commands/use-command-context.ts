import { useActiveFloorId, useEditorSession, useSceneGraph, useSelection } from '../../bridge'
import { useElementLabels } from '../elements/use-element-labels'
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
  const labels = useElementLabels(graph)
  const { show } = useToolFeedback()
  return {
    session,
    selection,
    graph,
    kinds,
    activeFloorId,
    armedToolKeepsSelection,
    openPalette,
    announceDeleted: (elements) => show({ announcement: deletedSentence(elements, labels) }),
  }
}
