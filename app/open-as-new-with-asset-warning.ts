import type { NotificationApi } from '../editor/design-system'
import type { DocumentHandle, LackingAssets, SessionPorts, SwitchFailure } from '../session'
import type { PackSupplies } from '../storage'
import { missingAssetsText } from './asset-report-text'
import { loadPackSupplies, type PackCatalog } from './pack-supplies'
import type { FlowOutcome, RunFlow } from './use-open-project'
import { warnOfMissingAssets } from './warn-of-missing-assets'

/** What an open as a new project runs on. */
export interface OpenAsNewContext {
  readonly runPageFlow: RunFlow
  /** The packs of the library, which supply assets. */
  readonly packs: PackCatalog | undefined
  readonly notifications: NotificationApi
}

/** The new project now open with the assets that it lacks, or why the current project stays open. */
export type OpenedAsNew<Refusal> =
  | ({ readonly ok: true; readonly handle: DocumentHandle } & LackingAssets)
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
 * Runs an open of a new project as a flow of the page, with a warning for the assets that the new
 * project lacks. Gives what the flow gave, or undefined when another flow ran so that this one did
 * not.
 */
export async function runWithAssetWarning<Refusal>(
  { runPageFlow, notifications }: Pick<OpenAsNewContext, 'runPageFlow' | 'notifications'>,
  open: (ports: SessionPorts, current: DocumentHandle | undefined) => Promise<OpenedAsNew<Refusal>>,
): Promise<FlowOutcome<Refusal> | undefined> {
  let lacking: LackingAssets | undefined
  const result = await runPageFlow<Refusal>(async (ports, current) => {
    const opened = await open(ports, current)
    lacking = opened.ok ? opened : undefined
    return opened
  })
  if (result?.ok === true && lacking !== undefined) {
    warnOfMissingAssets(lacking, notifications, missingAssetsText)
  }
  return result
}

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
  const result = await runWithAssetWarning<Refusal>(context, (ports, current) =>
    open(ports, current, supplied),
  )
  return result?.ok === false ? result.failure : undefined
}
