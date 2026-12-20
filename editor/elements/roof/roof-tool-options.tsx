import { useId } from 'react'
import { addRoofs, floorStoryCover, ROOF_KIND_ID } from '../../../core'
import { useActiveFloorId, useEditorSession, useSelection } from '../../../bridge'
import { useToolFeedback, type ToolFeedback } from '../../tools/tool-feedback-context'
import { coverRefusalSentence, storyCoveredSentence } from './roof-tool-messages'
import { roofsAgainstWalls } from './roofs-against-walls'
import { useRoofToolShape, type RoofToolShape } from './roof-tool-shape-context'

const SHAPES: readonly { id: RoofToolShape; label: string }[] = [
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'corners', label: 'Corners' },
]

function ShapeChoice() {
  const { shape, setShape } = useRoofToolShape()
  const groupName = useId()
  return (
    <fieldset role="radiogroup">
      <legend>Shape</legend>
      {SHAPES.map(({ id, label }) => (
        <label key={id}>
          <input
            type="radio"
            name={groupName}
            checked={shape === id}
            onChange={() => setShape(id)}
          />
          {label}
        </label>
      ))}
    </fieldset>
  )
}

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
    const project = session.getProject()
    const cover = floorStoryCover(project, floorId)
    if ('refusal' in cover) {
      showKeepingCandidate({ notice: coverRefusalSentence(cover.refusal) })
      return
    }
    const roofs = roofsAgainstWalls(project, floorId, cover.roofs).roofs
    const outcome = session.dispatch(addRoofs(floorId, roofs))
    if (outcome.status === 'rejected') {
      showKeepingCandidate({ notice: outcome.rejection.message })
      return
    }
    selection.setSelection(cover.roofs.map(({ id }) => ({ kind: ROOF_KIND_ID, id })))
    showKeepingCandidate({
      announcement: storyCoveredSentence(cover.roofs.length),
      transient: true,
    })
  }

  return (
    <>
      <ShapeChoice />
      <button type="button" onClick={coverStory}>
        Cover this story
      </button>
    </>
  )
}
