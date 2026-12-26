import type { ReactElement } from 'react'
import { Lock, LockOpen } from '@phosphor-icons/react'
import { IconButton } from '../../design-system'
import { LengthField, type LengthFieldProps } from '../../plan/length-field'
import type { BaySideLock } from './use-bay-side-lock'

interface BaySidePairProps {
  lock: BaySideLock
  left: LengthFieldProps
  right: LengthFieldProps
}

/** The two side lengths of a canted or box bay, with the lock between them. */
export function BaySidePair({ lock, left, right }: BaySidePairProps): ReactElement {
  const Padlock = lock.locked ? Lock : LockOpen
  return (
    <>
      <div className="ds-field__hint">
        Left and right are as seen from inside the room, facing the bay.
      </div>
      <LengthField {...left} />
      <div>
        <IconButton labeled aria-pressed={lock.locked} onClick={lock.toggle}>
          <Padlock size={16} aria-hidden="true" />
          <span>Keep both sides equal</span>
        </IconButton>
        <div role="status" className="ds-field__hint">
          {lock.status}
        </div>
      </div>
      <LengthField {...right} {...lock.follower} />
    </>
  )
}
