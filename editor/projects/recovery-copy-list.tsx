import { useId, type ReactElement } from 'react'
import { Button } from '../design-system'
import type { RecoveryCopy } from '../../session'
import { recoveryCopyLine } from './recovery-copy-text'
import './recovery-copy-list.css'

export type RecoveryCopiesView =
  | { readonly state: 'reading' }
  | { readonly state: 'listed'; readonly copies: readonly RecoveryCopy[] }
  | { readonly state: 'failed' }

export interface RecoveryCopyListProps {
  readonly view?: RecoveryCopiesView | undefined
  readonly onOpen?: ((copy: RecoveryCopy) => void) | undefined
  readonly busy?: boolean | undefined
}

const HEADING = 'Recovery copies'
const INTRODUCTION =
  'Vernacular keeps these copies of the project. A copy that opens becomes a new project, and the stored files stay unchanged.'
const DOES_NOT_OPEN = 'This copy does not open.'
const READING = 'Reading the recovery copies.'
const READ_FAILED = 'The recovery copies could not be read.'
const SENTENCE: Record<RecoveryCopiesView['state'], string> = {
  reading: READING,
  listed: INTRODUCTION,
  failed: READ_FAILED,
}
const OPEN_AS_NEW = 'Open as a new project'

interface RecoveryCopyItemProps {
  readonly copy: RecoveryCopy
  readonly lineId: string
  readonly onOpen?: ((copy: RecoveryCopy) => void) | undefined
  readonly busy?: boolean | undefined
}

function RecoveryCopyItem({ copy, lineId, onOpen, busy }: RecoveryCopyItemProps): ReactElement {
  return (
    <li className="recovery-copy-list__item">
      <span id={lineId} className="recovery-copy-list__line">
        {recoveryCopyLine(copy)}
      </span>
      {copy.verdict.opens ? (
        onOpen && (
          <Button aria-describedby={lineId} disabled={busy} onClick={() => onOpen(copy)}>
            {OPEN_AS_NEW}
          </Button>
        )
      ) : (
        <span className="recovery-copy-list__refusal">{DOES_NOT_OPEN}</span>
      )}
    </li>
  )
}

export function RecoveryCopyList({
  view,
  onOpen,
  busy,
}: RecoveryCopyListProps): ReactElement | null {
  const idBase = useId()
  if (!view || (view.state === 'listed' && view.copies.length === 0)) {
    return null
  }
  return (
    <section className="recovery-copy-list" aria-labelledby={`${idBase}-heading`}>
      <h3 id={`${idBase}-heading`} className="recovery-copy-list__heading">
        {HEADING}
      </h3>
      <p className="recovery-copy-list__introduction" role="status" aria-live="polite">
        {SENTENCE[view.state]}
      </p>
      {view.state === 'listed' && (
        <ul className="recovery-copy-list__items">
          {view.copies.map((copy, index) => (
            <RecoveryCopyItem
              key={copy.path}
              copy={copy}
              lineId={`${idBase}-${index}`}
              onOpen={onOpen}
              busy={busy}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
