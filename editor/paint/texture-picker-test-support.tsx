import type { ReactElement, ReactNode } from 'react'
import {
  AssetRegistryProvider,
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
  type EditorSession,
} from '../../bridge'
import {
  CommandRegistry,
  createEmptyProject,
  Dispatcher,
  registerPaintCommands,
  type Project,
  type SurfaceRef,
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
export function newPaintDispatcher(): { project: Project; dispatcher: Dispatcher<Project> } {
  const project = newHouseProject()
  const registry = new CommandRegistry<Project>()
  registerPaintCommands(registry)
  return { project, dispatcher: new Dispatcher<Project>(project, registry) }
}

/** An editor session over an empty project, with `selected` as the surface a paint choice lands on. */
export function newPaintSession(selected: SurfaceRef | null = null): {
  session: EditorSession
  wrap: (ui: ReactNode) => ReactElement
} {
  const session = createEditorSession(newHouseProject())
  const selection = createSurfaceSelectionStore()
  if (selected !== null) {
    selection.select(selected)
  }
  const wrap = (ui: ReactNode): ReactElement => (
    <EditorSessionProvider session={session}>
      <SurfaceSelectionProvider store={selection}>{ui}</SurfaceSelectionProvider>
    </EditorSessionProvider>
  )
  return { session, wrap }
}
