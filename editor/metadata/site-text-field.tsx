import { useId, type KeyboardEvent, type ReactElement } from 'react'
import { Field, isComposingKey } from '../design-system'

export interface SiteTextFieldProps {
  label: string
  text: string
  /** Why the text was refused, or null. The field is marked invalid while it has an error. */
  error?: string | null
  onType: (text: string) => void
  /** Called on Enter and on blur, edited or not. */
  onCommit: () => void
}

/** A text field of the Site section. Its owner holds the text and decides what a commit sends. */
export function SiteTextField(props: SiteTextFieldProps): ReactElement {
  const { label, text, error = null, onType, onCommit } = props
  const inputId = useId()

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter' && !isComposingKey(event)) onCommit()
  }

  return (
    <Field htmlFor={inputId} label={label} hint={error} hintRole="alert">
      <input
        id={inputId}
        type="text"
        value={text}
        aria-invalid={error === null ? undefined : 'true'}
        onChange={(event) => onType(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={onCommit}
      />
    </Field>
  )
}
