import type { KeyboardEvent, ReactElement } from 'react'
import { Field, isComposingKey } from '../design-system'
import { useFollowingText } from '../elements/use-following-text'

export interface NameFieldProps {
  inputId: string
  /** The stored name; empty when there is none. The text follows it unless an edit is pending. */
  name: string
  /** Called on Enter or blur, only when the text was edited since the last commit. */
  onCommit: (name: string) => void
}

/** The name field of an inspector. */
export function NameField({ inputId, name, onCommit }: NameFieldProps): ReactElement {
  const { text, edited, typeText, settle, settleOn } = useFollowingText(name)

  function commit(): void {
    if (!edited) return
    settle()
    onCommit(text)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (isComposingKey(event)) return
    if (event.key === 'Enter') commit()
    if (event.key === 'Escape') settleOn(name)
  }

  return (
    <Field htmlFor={inputId} label="Name">
      <input
        id={inputId}
        type="text"
        value={text}
        onChange={(event) => typeText(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={commit}
      />
    </Field>
  )
}
