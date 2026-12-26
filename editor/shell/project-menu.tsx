import { useState, type FormEvent, type ReactElement } from 'react'
import {
  Button,
  Field,
  IconButton,
  isComposingKey,
  isRepeatedEnter,
  useFocusOnOpen,
  useMenuButton,
  useOpenerFocus,
  type MenuButton,
} from '../design-system'
import './project-menu.css'

interface RecentProject {
  id: string
  name: string
}

export interface ProjectMenuProps {
  onNewProject?: (() => void) | undefined
  onSave?: (() => void) | undefined
  onSwitchProjects?: (() => void) | undefined
  onImportFile?: (() => void) | undefined
  onOpenFolder?: (() => void) | undefined
  onOpenRecent?: ((id: string) => void) | undefined
  recentProjects?: RecentProject[] | undefined
  /** The current project name, seeded into the inline rename form. */
  projectName?: string | undefined
  /** Renames the project; absent hides the inline rename affordance. */
  onRename?: ((name: string) => void) | undefined
}

interface MenuItem {
  /** Unique among the rows: a recent row is keyed by its project id, apart from the action rows. */
  key: string
  label: string
  onSelect: () => void
}

interface ProjectMenuItemsInput extends ProjectMenuProps {
  onStartRename: (() => void) | undefined
}

// The action entries, in display order, each with the handler that wires it or undefined.
function actionEntries({
  onNewProject,
  onSwitchProjects,
  onImportFile,
  onOpenFolder,
  onSave,
  onStartRename,
}: ProjectMenuItemsInput): [key: string, label: string, onSelect: (() => void) | undefined][] {
  return [
    ['action:new-project', 'New project', onNewProject],
    ['action:switch-projects', 'Switch projects', onSwitchProjects],
    ['action:import-file', 'Import file', onImportFile],
    ['action:open-folder', 'Open folder', onOpenFolder],
    ['action:save', 'Save', onSave],
    ['action:rename', 'Rename', onStartRename],
  ]
}

// Build the menu entries from the wired handlers, in display order: the actions, then the recent
// projects.
function projectMenuItems(input: ProjectMenuItemsInput): MenuItem[] {
  const items: MenuItem[] = []
  for (const [key, label, onSelect] of actionEntries(input)) {
    if (onSelect) {
      items.push({ key, label, onSelect })
    }
  }
  const { onOpenRecent, recentProjects } = input
  if (onOpenRecent && recentProjects) {
    for (const project of recentProjects) {
      items.push({
        key: `recent:${project.id}`,
        label: project.name,
        onSelect: () => onOpenRecent(project.id),
      })
    }
  }
  return items
}

const PROJECT_NAME_INPUT_ID = 'project-menu-rename-name'

interface ProjectRenameFormProps {
  initialName: string
  onCommit: (name: string) => void
  onCancel: () => void
}

// Inline editor for the project name, swapped in for the menu list. Enter (form
// submit) commits the draft; Escape abandons it and restores the menu.
function ProjectRenameForm({
  initialName,
  onCommit,
  onCancel,
}: ProjectRenameFormProps): ReactElement {
  const [draft, setDraft] = useState(initialName)
  const inputRef = useFocusOnOpen()
  const submit = (event: FormEvent): void => {
    event.preventDefault()
    onCommit(draft)
  }
  return (
    <form className="project-menu__rename" onSubmit={submit}>
      <Field htmlFor={PROJECT_NAME_INPUT_ID} label="Project name">
        <input
          id={PROJECT_NAME_INPUT_ID}
          className="project-menu__rename-input"
          value={draft}
          ref={inputRef}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (isRepeatedEnter(event)) {
              event.preventDefault()
            }
            // An Escape that cancels an input method candidate is not a cancel of the rename.
            if (event.key === 'Escape' && !isComposingKey(event)) {
              onCancel()
            }
          }}
        />
      </Field>
      <Button type="submit">Save name</Button>
    </form>
  )
}

interface ProjectMenuListProps {
  items: MenuItem[]
  menu: MenuButton<HTMLDivElement>
}

// The open menu list: each entry closes the menu and runs its handler.
function ProjectMenuList({ items, menu }: ProjectMenuListProps): ReactElement {
  return (
    <ul className="project-menu__list" {...menu.menuProps}>
      {items.map((item) => (
        <li key={item.key} role="none">
          <Button
            role="menuitem"
            className="project-menu__row"
            onClick={() => menu.choose(item.onSelect)}
          >
            {item.label}
          </Button>
        </li>
      ))}
    </ul>
  )
}

interface ProjectMenuContentInput {
  renaming: boolean
  menu: MenuButton<HTMLDivElement>
  items: MenuItem[]
  renameForm: ReactElement
}

function projectMenuContent({
  renaming,
  menu,
  items,
  renameForm,
}: ProjectMenuContentInput): ReactElement | null {
  if (renaming) {
    return renameForm
  }
  if (menu.open) {
    return <ProjectMenuList items={items} menu={menu} />
  }
  return null
}

// Whether the inline rename form is open. Closing it gives the focus back to the menu button.
function useProjectRename() {
  const [renaming, setRenaming] = useState(false)
  const opener = useOpenerFocus<HTMLButtonElement>()
  const startRename = (): void => setRenaming(true)
  const closeRename = (): void => {
    opener.giveBack()
    setRenaming(false)
  }
  return { renaming, startRename, closeRename, triggerRef: opener.ref }
}

// The project menu anchored near the wordmark. It collapses the project actions and the recent
// projects into one dropdown, rendering only the entries whose handler is wired
// and nothing at all when none are.
export function ProjectMenu(props: ProjectMenuProps) {
  const menu = useMenuButton<HTMLDivElement>()
  const { renaming, startRename, closeRename, triggerRef } = useProjectRename()
  const { projectName, onRename } = props
  const items = projectMenuItems({
    ...props,
    onStartRename: onRename ? startRename : undefined,
  })
  if (items.length === 0) {
    return null
  }
  const commitRename = (name: string): void => {
    onRename?.(name)
    closeRename()
  }
  const renameForm = (
    <ProjectRenameForm
      initialName={projectName ?? ''}
      onCommit={commitRename}
      onCancel={closeRename}
    />
  )
  return (
    <div className="project-menu" ref={menu.containerRef}>
      <IconButton
        labeled
        ref={triggerRef}
        className="project-menu__trigger-shape"
        {...menu.triggerProps}
      >
        <span>Project</span>
        <span aria-hidden="true">▾</span>
      </IconButton>
      {projectMenuContent({ renaming, menu, items, renameForm })}
    </div>
  )
}
