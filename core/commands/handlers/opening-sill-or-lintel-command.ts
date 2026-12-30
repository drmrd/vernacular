import { withoutUnsetKeys } from '../../elements/project-slices'
import { requireStoneSizes } from '../../model/opening-length-rules'
import type {
  OpeningLintel,
  OpeningSill,
  SillOrLintelSetting,
} from '../../model/opening-sill-and-lintel'
import type { Opening, Project } from '../../model/types'
import type { CommandHandler, CommandOf } from '../command'
import { changeOpening } from './change-opening'
import type { OpeningCommands } from './opening-commands'

export const SET_OPENING_SILL_OR_LINTEL = 'floor/set-opening-sill-or-lintel'

/** One part of an opening and its new setting; `null` makes the part follow the cladding again. */
export type OpeningSillOrLintelChange =
  | { part: 'sill'; value: OpeningSill | null }
  | { part: 'lintel'; value: OpeningLintel | null }

export interface SetOpeningSillOrLintelParams {
  floorId: string
  openingId: string
  change: OpeningSillOrLintelChange
}

export function setOpeningSillOrLintel(
  floorId: string,
  openingId: string,
  change: OpeningSillOrLintelChange,
): CommandOf<OpeningCommands, typeof SET_OPENING_SILL_OR_LINTEL> {
  return {
    type: SET_OPENING_SILL_OR_LINTEL,
    params: { floorId, openingId, change },
    description: `Set ${change.part}`,
  }
}

/** The setting as an opening stores it: checked, and without the sizes that are not given. */
function settingToStore(setting: SillOrLintelSetting): SillOrLintelSetting {
  switch (setting.kind) {
    case 'none':
      return { kind: 'none' }
    case 'stone':
      requireStoneSizes(setting)
      return withoutUnsetKeys(setting)
    default:
      throw new Error(`Unknown sill or lintel: ${JSON.stringify(setting)}`)
  }
}

function withSillOrLintel(opening: Opening, { part, value }: OpeningSillOrLintelChange): Opening {
  const changed = { ...opening }
  if (value === null) {
    delete changed[part]
  } else {
    changed[part] = settingToStore(value)
  }
  return changed
}

export const setOpeningSillOrLintelHandler: CommandHandler<Project, SetOpeningSillOrLintelParams> =
  {
    apply(state, params) {
      changeOpening(state, params, (opening) => withSillOrLintel(opening, params.change))
    },
  }
