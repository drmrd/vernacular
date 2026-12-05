import { useEffect, useState } from 'react'
import type { RecoveryCopiesView } from '../editor/projects'
import {
  listRecoveryCopies,
  openRecoveryCopyAsNew,
  type RecoveryCopy,
  type SessionPorts,
  type SwitchFailure,
} from '../session'
import { openAsNewWithAssetWarning, type OpenAsNewContext } from './open-as-new-with-asset-warning'
import type { PageNotice } from './resolve-place'

/** What the list of recovery copies of the dialog runs on. */
export interface RecoveryCopiesParts extends OpenAsNewContext {
  readonly ports: SessionPorts | null
  /** The stored project that did not open and that the dialog shows. Absent: no list. */
  readonly listed: ListedProject | undefined
  /** Shows a failure of the open of a copy as the failure of a try of the card. */
  readonly onTryFailed: (id: string, failure: SwitchFailure) => void
}

/** The recovery copies of the dialog, and the open of one as a new project. */
export interface RecoveryCopiesState {
  /** Absent: the dialog shows no list. */
  readonly view: RecoveryCopiesView | undefined
  readonly open: (copy: RecoveryCopy) => void
  /** True while a copy opens. */
  readonly busy: boolean
}

/** The stored project whose copies the dialog lists, with the failure that its notice gave. */
export type ListedProject = PageNotice

const COPY_CHANGED_WARNING = 'The copy changed after the list was read. The list is read again.'

/**
 * The view with the failure and the read that it was read for, so that neither a read for another
 * failure nor an earlier read is shown.
 */
interface ViewRead {
  readonly failure: SwitchFailure
  readonly readNumber: number
  readonly view: RecoveryCopiesView
}

/**
 * Reads the copies of the listed project each time another failure of a project shows, and each
 * time `readNumber` changes.
 */
function useListedCopies(
  ports: SessionPorts | null,
  listed: ListedProject | undefined,
  readNumber: number,
): RecoveryCopiesView | undefined {
  const [read, setRead] = useState<ViewRead | null>(null)
  const id = listed?.id
  const failure = listed?.failure
  useEffect(() => {
    if (ports === null || id === undefined || failure === undefined) {
      return
    }
    let current = true
    void listRecoveryCopies(ports, id).then((result) => {
      if (current) {
        const view: RecoveryCopiesView = result.ok
          ? { state: 'listed', copies: result.copies }
          : { state: 'failed' }
        setRead({ failure, readNumber, view })
      }
    })
    return () => {
      current = false
    }
  }, [ports, id, failure, readNumber])
  if (failure === undefined) {
    return undefined
  }
  return read?.failure === failure && read.readNumber === readNumber
    ? read.view
    : { state: 'reading' }
}

/** What the open of a copy runs on, with the read of the list again for a copy that changed. */
interface OpenCopyParts extends RecoveryCopiesParts {
  readonly readAgain: () => void
}

/**
 * Opens a listed copy as a new project, with a warning for the assets that it lacks. A copy that
 * changed after the list was read warns and reads the list again.
 */
async function openCopy(id: string, copy: RecoveryCopy, parts: OpenCopyParts) {
  const failure = await openAsNewWithAssetWarning(parts, (ports, current, supplied) =>
    openRecoveryCopyAsNew(ports, current, { id, copy, ...supplied }),
  )
  if (failure === undefined) {
    return
  }
  if (failure.kind === 'copy-changed') {
    parts.notifications.warning(COPY_CHANGED_WARNING)
    parts.readAgain()
  } else {
    parts.onTryFailed(id, failure)
  }
}

/**
 * The recovery copies of a stored project that did not open, and the open of one as a new
 * project. One copy opens at a time, so a second click while one opens does nothing.
 */
export function useRecoveryCopies(parts: RecoveryCopiesParts): RecoveryCopiesState {
  const { listed } = parts
  const [readNumber, setReadNumber] = useState(0)
  const view = useListedCopies(parts.ports, listed, readNumber)
  const [busy, setBusy] = useState(false)
  const readAgain = () => {
    setReadNumber((count) => count + 1)
  }
  const open = (copy: RecoveryCopy) => {
    if (listed !== undefined && !busy) {
      setBusy(true)
      void openCopy(listed.id, copy, { ...parts, readAgain }).finally(() => {
        setBusy(false)
      })
    }
  }
  return { view, open, busy }
}
