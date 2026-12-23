import { StrictMode, useState, useSyncExternalStore, type ReactElement } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EditorSessionProvider, type EditorSession } from '../../bridge'
import { DEFAULT_METRIC_PREFERENCES, setChimney } from '../../core'
import { createEditorSession } from '../../session/testing'
import { CHIMNEY_ID, projectWith, stack } from '../elements/chimney/chimney-inspector-test-support'
import { LengthField } from './length-field'
import { elapse, installFakeClock } from './live-field-test-support'
import { useLiveEdit } from './use-live-edit'
import { LIVE_ENTRY_PAUSE_MS } from './use-live-entry'

installFakeClock()

const STORED_MM = stack().width

/** The owner of one live width field, over the session. */
function WidthOwner({ session }: { session: EditorSession }): ReactElement {
  // The scene graph is new after each change, which the project need not be.
  useSyncExternalStore(session.subscribe, session.getSceneGraph)
  const project = session.getProject()
  const live = useLiveEdit()
  return (
    <LengthField
      inputId="chimney-width"
      label="Width"
      valueMm={project.chimneys![0]!.width}
      preferences={DEFAULT_METRIC_PREFERENCES}
      liveEdit={live}
      onCommitMm={(width) => live.apply(setChimney(CHIMNEY_ID, { width }))}
    />
  )
}

/** A live width field in Strict Mode, which mounts, unmounts, and mounts each effect again. */
function renderWidthInStrictMode() {
  const session = createEditorSession(projectWith([stack()]))
  let setShown: (shown: boolean) => void = () => undefined
  function Scene(): ReactElement {
    const [shown, set] = useState(true)
    setShown = set
    return (
      <EditorSessionProvider session={session}>
        {shown ? <WidthOwner session={session} /> : null}
      </EditorSessionProvider>
    )
  }
  render(
    <StrictMode>
      <Scene />
    </StrictMode>,
  )
  const input = () => screen.getByLabelText<HTMLInputElement>('Width')
  const type = (text: string) => fireEvent.change(input(), { target: { value: text } })
  const unmountField = () => act(() => setShown(false))
  const undo = () => act(() => session.undo())
  const width = () => session.getProject().chimneys![0]!.width
  const committedWidth = () => session.getCommittedProject().chimneys![0]!.width
  return { session, input, type, unmountField, undo, width, committedWidth }
}

/** A field that has applied 1100 mm and still has its edit open. */
function widthWithOneValueApplied() {
  const field = renderWidthInStrictMode()
  field.type('1.1')
  elapse(LIVE_ENTRY_PAUSE_MS)
  expect(field.width()).toBe(1100)
  expect(field.committedWidth()).toBe(STORED_MM)
  return field
}

describe('a live edit in Strict Mode', () => {
  it('records the value the plan shows and drops the held-back one when the field unmounts', () => {
    const field = widthWithOneValueApplied()
    field.type('1.7')

    field.unmountField()
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(field.committedWidth()).toBe(1100)
    field.undo()
    expect(field.width()).toBe(STORED_MM)
    expect(field.session.canUndo()).toBe(false)
  })

  it('leaves an edit undone elsewhere undone, and Enter then shows the stored value', () => {
    const field = widthWithOneValueApplied()

    field.undo()
    expect(field.width()).toBe(STORED_MM)
    elapse(LIVE_ENTRY_PAUSE_MS)
    fireEvent.keyDown(field.input(), { key: 'Enter' })

    expect(field.width()).toBe(STORED_MM)
    expect(field.input()).toHaveValue('0.8')
    expect(field.session.canRedo()).toBe(true)
  })

  it('applies the same value again when it is typed after an undo elsewhere', () => {
    const field = widthWithOneValueApplied()
    field.undo()

    field.type('1.10')
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(field.width()).toBe(1100)
    expect(field.committedWidth()).toBe(STORED_MM)
  })
})
