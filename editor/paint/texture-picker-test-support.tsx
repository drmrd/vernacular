import type { ReactElement, ReactNode } from 'react'
import {
  AssetRegistryProvider,
  EditorSessionProvider,
  SelectionProvider,
  SurfaceSelectionProvider,
  createSelectionStore,
  createSurfaceSelectionStore,
  type EditorSession,
} from '../../bridge'
import {
  CommandRegistry,
  createEmptyProject,
  createFloor,
  createWall,
  Dispatcher,
  registerPaintCommands,
  WALL_KIND_ID,
  type Project,
  type SurfaceRef,
  type ProjectCommandMap,
} from '../../core'
import type { TextureItem } from '../../session'
import { AssetRegistry, createEditorSession } from '../../session/testing'

/** The scope of the sample pack the fixture textures come from. */
export const TEXTURE_PACK_SCOPE = 'pack:meadow-textures@1.0.0'

export const GRASS: TextureItem = {
  reference: { scope: TEXTURE_PACK_SCOPE, contentHash: 'grass-hash' },
  name: 'Mown grass',
  categories: ['ground'],
  tileSize: { width: 1000, height: 1000 },
  eras: ['mid-century'],
  license: 'CC0-1.0',
  attribution: 'Vernacular project',
  mediaType: 'image/png',
}

export const BRICK: TextureItem = {
  reference: { scope: TEXTURE_PACK_SCOPE, contentHash: 'brick-hash' },
  name: 'Red brick',
  categories: ['wall'],
  tileSize: { width: 600, height: 300 },
  eras: ['mid-century'],
  license: 'CC0-1.0',
  attribution: 'Vernacular project',
  mediaType: 'image/png',
}

/** Wraps `ui` so the installed textures it lists are `textures`. */
export function withInstalledTextures(textures: TextureItem[], ui: ReactElement): ReactElement {
  const registry = new AssetRegistry([
    {
      kind: 'pack',
      source: {
        id: TEXTURE_PACK_SCOPE,
        read: async () => undefined,
        textures: async () => textures,
      },
    },
  ])
  return <AssetRegistryProvider registry={registry}>{ui}</AssetRegistryProvider>
}

/** An empty metric project of a Victorian house, the starting point of the paint specs. */
export function newHouseProject(): Project {
  return createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
}

/** An empty project with the paint commands wired to a dispatcher that edits it in place. */
export function newPaintDispatcher(): {
  project: Project
  dispatcher: Dispatcher<Project, ProjectCommandMap>
} {
  const project = newHouseProject()
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerPaintCommands(registry)
  return { project, dispatcher: new Dispatcher(project, registry) }
}

/**
 * An editor session over a project with one floor and the wall `selected` names, with `selected`
 * as the surface a paint choice lands on. It supports a wall face only: it selects the wall that
 * owns the face, as picking it does in the app. A floor or ceiling would leave the entity
 * selection empty and the shelf inert, so pass a wall face from every caller.
 */
export function newPaintSession(selected: SurfaceRef | null = null): {
  session: EditorSession
  wrap: (ui: ReactNode) => ReactElement
} {
  const project = newHouseProject()
  const wallId = selected?.kind === 'wall-face' ? selected.wallId : 'w1'
  const wall = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: wallId })
  project.floors = [createFloor('G', { id: 'g', walls: [wall] })]
  const session = createEditorSession(project)
  const selection = createSurfaceSelectionStore()
  const entities = createSelectionStore()
  if (selected !== null) {
    selection.select(selected)
    if (selected.kind === 'wall-face') {
      entities.select({ kind: WALL_KIND_ID, id: selected.wallId })
    }
  }
  const wrap = (ui: ReactNode): ReactElement => (
    <EditorSessionProvider session={session}>
      <SelectionProvider store={entities}>
        <SurfaceSelectionProvider store={selection}>{ui}</SurfaceSelectionProvider>
      </SelectionProvider>
    </EditorSessionProvider>
  )
  return { session, wrap }
}
