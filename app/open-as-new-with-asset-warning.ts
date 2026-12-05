import type { NotificationApi } from '../editor/design-system'
import type { DocumentHandle, SessionPorts, SwitchFailure } from '../session'
import type { PackSupplies } from '../storage'
import { missingAssetsText } from './open-failure-text'
import { loadPackSupplies, type PackCatalog } from './pack-supplies'
import type { RunFlow } from './use-open-project'

/** What an open as a new project runs on. */
export interface OpenAsNewContext {
  readonly runPageFlow: RunFlow
  /** The packs of the library, which supply assets. */
  readonly packs: PackCatalog | undefined
  readonly notifications: NotificationApi
}

/** The new project now open with the assets that it lacks, or why the current project stays open. */
export type OpenedAsNew<Refusal> =
  | {
      readonly ok: true
      readonly handle: DocumentHandle
      readonly missingAssets: readonly string[]
    }
  | { readonly ok: false; readonly failure: SwitchFailure | Refusal }

/** Where installed packs supply assets from, ready to spread into a request. */
export interface SuppliedByPacks {
  readonly packSupplies?: PackSupplies
}

/** An open of a project as a new one, given where installed packs supply assets from. */
export type OpenAsNew<Refusal> = (
  ports: SessionPorts,
  current: DocumentHandle | undefined,
  supplied: SuppliedByPacks,
) => Promise<OpenedAsNew<Refusal>>

/**
 * Runs the open as a flow of the page, with a warning for the assets that the new project lacks.
 * Gives why the project did not open, for the caller to show. Gives undefined when it opened, and
 * when another flow ran so that this one did not.
 */
export async function openAsNewWithAssetWarning<Refusal>(
  context: OpenAsNewContext,
  open: OpenAsNew<Refusal>,
): Promise<SwitchFailure | Refusal | undefined> {
  const packSupplies = await loadPackSupplies(context.packs)
  const supplied: SuppliedByPacks = packSupplies === undefined ? {} : { packSupplies }
  let missingAssets: readonly string[] = []
  const result = await context.runPageFlow<Refusal>(async (ports, current) => {
    const opened = await open(ports, current, supplied)
    missingAssets = opened.ok ? opened.missingAssets : []
    return opened
  })
  if (result?.ok === true && missingAssets.length > 0) {
    context.notifications.warning(missingAssetsText(missingAssets.length))
  }
  return result?.ok === false ? result.failure : undefined
}
