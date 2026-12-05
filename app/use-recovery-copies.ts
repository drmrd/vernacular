import { useEffect, useState } from 'react'
import type { NotificationApi } from '../editor/design-system'
import type { RecoveryCopiesView } from '../editor/projects'
import {
  listRecoveryCopies,
  openRecoveryCopyAsNew,
  type RecoveryCopy,
  type SessionPorts,
  type SwitchFailure,
} from '../session'
import { missingAssetsText } from './open-failure-text'
import { loadPackSupplies, type PackCatalog } from './pack-supplies'
import type { RunFlow } from './use-open-project'

/** What the list of recovery copies of the dialog runs on. */
export interface RecoveryCopiesParts {
  readonly ports: SessionPorts | null
  /** The stored project that did not open and that the dialog shows. Absent: no list. */
  readonly listed: ListedProject | undefined
  readonly runPageFlow: RunFlow
  /** The packs of the library, which supply assets. */
  readonly packs: PackCatalog | undefined
  readonly notifications: NotificationApi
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
export interface ListedProject {
  readonly id: string
  readonly failure: SwitchFailure
}

/** The view read for the failure that it was read for, so a read for another failure is not shown. */
interface ViewRead {
  readonly failure: SwitchFailure
  readonly view: RecoveryCopiesView
}

/** Reads the copies of the listed project each time another failure of a project shows. */
function useListedCopies(
  ports: SessionPorts | null,
  listed: ListedProject | undefined,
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
        setRead({ failure, view })
      }
    })
    return () => {
      current = false
    }
  }, [ports, id, failure])
  if (failure === undefined) {
    return undefined
  }
  return read?.failure === failure ? read.view : { state: 'reading' }
}

/** Opens a listed copy as a new project, with a warning for the assets that it lacks. */
async function openCopy(id: string, copy: RecoveryCopy, parts: RecoveryCopiesParts) {
  const packSupplies = await loadPackSupplies(parts.packs)
  let missingAssets: readonly string[] = []
  const result = await parts.runPageFlow(async (ports, current) => {
    const opened = await openRecoveryCopyAsNew(ports, current, {
      id,
      copy,
      ...(packSupplies === undefined ? {} : { packSupplies }),
    })
    missingAssets = opened.ok ? opened.missingAssets : []
    return opened
  })
  if (result?.ok === false) {
    if (result.failure.kind !== 'copy-changed') {
      parts.onTryFailed(id, result.failure)
    }
  } else if (result?.ok === true && missingAssets.length > 0) {
    parts.notifications.warning(missingAssetsText(missingAssets.length))
  }
}

/**
 * The recovery copies of a stored project that did not open, and the open of one as a new
 * project. One copy opens at a time, so a second click while one opens does nothing.
 */
export function useRecoveryCopies(parts: RecoveryCopiesParts): RecoveryCopiesState {
  const { listed } = parts
  const view = useListedCopies(parts.ports, listed)
  const [busy, setBusy] = useState(false)
  const open = (copy: RecoveryCopy) => {
    if (listed !== undefined && !busy) {
      setBusy(true)
      void openCopy(listed.id, copy, parts).finally(() => {
        setBusy(false)
      })
    }
  }
  return { view, open, busy }
}
