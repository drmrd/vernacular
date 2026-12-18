import { addRoofs, floorStoryCover, ROOF_KIND_ID } from '../../../core'
import { useActiveFloorId, useEditorSession, useSelection } from '../../../bridge'
import { useToolFeedback, type ToolFeedback } from '../../tools/tool-feedback-context'
import { coverRefusalSentence, storyCoveredSentence } from './roof-tool-messages'

export function RoofToolOptions() {
  const session = useEditorSession()
  const floorId = useActiveFloorId()
  const selection = useSelection()
  const { feedback, show } = useToolFeedback()
  // The sentence replaces the plan's feedback, but the keyboard candidate stays where it is.
  const showKeepingCandidate = (sentence: ToolFeedback) =>
    show(feedback.candidate ? { ...sentence, candidate: feedback.candidate } : sentence)

  function coverStory() {
    if (floorId === null) return
    const cover = floorStoryCover(session.getProject(), floorId)
    if ('refusal' in cover) {
      showKeepingCandidate({ notice: coverRefusalSentence(cover.refusal) })
      return
    }
    session.dispatch(addRoofs(floorId, cover.roofs))
    selection.setSelection(cover.roofs.map(({ id }) => ({ kind: ROOF_KIND_ID, id })))
    showKeepingCandidate({
      announcement: storyCoveredSentence(cover.roofs.length),
      transient: true,
    })
  }

  return (
    <button type="button" onClick={coverStory}>
      Cover this story
    </button>
  )
}
