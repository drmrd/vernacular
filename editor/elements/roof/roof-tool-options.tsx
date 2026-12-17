import { addRoofs, floorStoryCover, ROOF_KIND_ID } from '../../../core'
import { useActiveFloorId, useEditorSession, useSelection } from '../../../bridge'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { coverRefusalSentence, storyCoveredSentence } from './roof-tool-messages'

export function RoofToolOptions() {
  const session = useEditorSession()
  const floorId = useActiveFloorId()
  const selection = useSelection()
  const { show } = useToolFeedback()

  function coverStory() {
    if (floorId === null) return
    const cover = floorStoryCover(session.getProject(), floorId)
    if ('refusal' in cover) {
      show({ notice: coverRefusalSentence(cover.refusal) })
      return
    }
    session.dispatch(addRoofs(floorId, cover.roofs))
    selection.setSelection(cover.roofs.map(({ id }) => ({ kind: ROOF_KIND_ID, id })))
    show({ announcement: storyCoveredSentence(cover.roofs.length), transient: true })
  }

  return (
    <button type="button" onClick={coverStory}>
      Cover this story
    </button>
  )
}
