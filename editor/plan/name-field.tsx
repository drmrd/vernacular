import type { ReactElement } from 'react'
import { answerEntryKey, Field } from '../design-system'
import { useFollowingText } from '../elements/use-following-text'

export interface NameFieldProps {
  inputId: string
  /** Replaces the default visible label, for a text that is no name but is edited like one. */
  label?: string
  /** The stored name; empty when there is none. The text follows it unless an edit is pending. */
  name: string
  /** Called on Enter or blur, only when the text was edited since the last commit. */
  onCommit: (name: string) => void
}

/** The name field of an inspector. */
export function NameField({
  inputId,
  label = 'Name',
  name,
  onCommit,
}: NameFieldProps): ReactElement {
  const { text, edited, typeText, settle, settleOn } = useFollowingText(name)

  function commit(): void {
    if (!edited) return
    settle()
    onCommit(text)
  }

  return (
    <Field htmlFor={inputId} label={label}>
      <input
        id={inputId}
        type="text"
        value={text}
        onChange={(event) => typeText(event.target.value)}
        onKeyDown={(event) =>
          answerEntryKey(event, { enter: commit, escape: () => settleOn(name) })
        }
        onBlur={commit}
      />
    </Field>
  )
}
