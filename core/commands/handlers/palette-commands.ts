import type { NamedColor } from '../../color/color'
import type { Project, ProjectPalette } from '../../model/types'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'

export const CREATE_PROJECT_PALETTE = 'palette/create'

export interface CreateProjectPaletteParams {
  palette: ProjectPalette
}

export function createProjectPalette(init: {
  id: string
  name: string
  description?: string
}): CommandOf<PaletteCommands, typeof CREATE_PROJECT_PALETTE> {
  const palette: ProjectPalette = {
    id: init.id,
    name: init.name,
    colors: [],
    ...(init.description !== undefined ? { description: init.description } : {}),
  }
  return { type: CREATE_PROJECT_PALETTE, params: { palette }, description: 'Create palette' }
}

const createProjectPaletteHandler: CommandHandler<Project, CreateProjectPaletteParams> = {
  apply(state, params) {
    // Reassign the whole palettes slice so the inverse-capture proxy records the
    // root-level change and undo restores the prior reference (including back to
    // an absent array).
    state.palettes = [...(state.palettes ?? []), params.palette]
  },
}

export const REMOVE_PROJECT_PALETTE = 'palette/remove'

export interface RemoveProjectPaletteParams {
  paletteId: string
}

export function removeProjectPalette(
  paletteId: string,
): CommandOf<PaletteCommands, typeof REMOVE_PROJECT_PALETTE> {
  return { type: REMOVE_PROJECT_PALETTE, params: { paletteId }, description: 'Remove palette' }
}

const removeProjectPaletteHandler: CommandHandler<Project, RemoveProjectPaletteParams> = {
  apply(state, params) {
    const remaining = (state.palettes ?? []).filter((palette) => palette.id !== params.paletteId)
    // The palettes field treats an absent array as "none", so collapse an emptied
    // list back to undefined rather than leaving a contract-violating empty array.
    state.palettes = remaining.length > 0 ? remaining : undefined
  },
}

export const RENAME_PROJECT_PALETTE = 'palette/rename'

export interface RenameProjectPaletteParams {
  paletteId: string
  name: string
}

export function renameProjectPalette(
  paletteId: string,
  name: string,
): CommandOf<PaletteCommands, typeof RENAME_PROJECT_PALETTE> {
  return {
    type: RENAME_PROJECT_PALETTE,
    params: { paletteId, name },
    description: 'Rename palette',
  }
}

const renameProjectPaletteHandler: CommandHandler<Project, RenameProjectPaletteParams> = {
  apply(state, params) {
    state.palettes = (state.palettes ?? []).map((palette) =>
      palette.id === params.paletteId ? { ...palette, name: params.name } : palette,
    )
  },
}

export const ADD_PALETTE_COLOR = 'palette/add-color'

export interface AddPaletteColorParams {
  paletteId: string
  color: NamedColor
}

export function addPaletteColor(
  paletteId: string,
  color: NamedColor,
): CommandOf<PaletteCommands, typeof ADD_PALETTE_COLOR> {
  return { type: ADD_PALETTE_COLOR, params: { paletteId, color }, description: 'Add palette color' }
}

const addPaletteColorHandler: CommandHandler<Project, AddPaletteColorParams> = {
  apply(state, params) {
    state.palettes = (state.palettes ?? []).map((palette) =>
      palette.id === params.paletteId
        ? { ...palette, colors: [...palette.colors, params.color] }
        : palette,
    )
  },
}

export const REMOVE_PALETTE_COLOR = 'palette/remove-color'

export interface RemovePaletteColorParams {
  paletteId: string
  index: number
}

export function removePaletteColor(
  paletteId: string,
  index: number,
): CommandOf<PaletteCommands, typeof REMOVE_PALETTE_COLOR> {
  return {
    type: REMOVE_PALETTE_COLOR,
    params: { paletteId, index },
    description: 'Remove palette color',
  }
}

const removePaletteColorHandler: CommandHandler<Project, RemovePaletteColorParams> = {
  apply(state, params) {
    state.palettes = (state.palettes ?? []).map((palette) => {
      if (palette.id !== params.paletteId) {
        return palette
      }
      const colors = [...palette.colors]
      colors.splice(params.index, 1)
      return { ...palette, colors }
    })
  },
}

export interface PaletteCommands {
  [CREATE_PROJECT_PALETTE]: CreateProjectPaletteParams
  [REMOVE_PROJECT_PALETTE]: RemoveProjectPaletteParams
  [RENAME_PROJECT_PALETTE]: RenameProjectPaletteParams
  [ADD_PALETTE_COLOR]: AddPaletteColorParams
  [REMOVE_PALETTE_COLOR]: RemovePaletteColorParams
}

export function registerPaletteCommands(
  registry: CommandRegistrar<Project, PaletteCommands>,
): void {
  registry.register(CREATE_PROJECT_PALETTE, createProjectPaletteHandler)
  registry.register(REMOVE_PROJECT_PALETTE, removeProjectPaletteHandler)
  registry.register(RENAME_PROJECT_PALETTE, renameProjectPaletteHandler)
  registry.register(ADD_PALETTE_COLOR, addPaletteColorHandler)
  registry.register(REMOVE_PALETTE_COLOR, removePaletteColorHandler)
}
