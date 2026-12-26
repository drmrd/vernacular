import {
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactElement,
  type Ref,
} from 'react'
import type { ProjectCommand, EnvironmentScene, EnvironmentState } from '../../core'
import {
  addEnvironmentScene,
  applyEnvironmentScene,
  captureEnvironmentScene,
  formatObservationDateTime,
  isBlankName,
  parseObservationInstant,
  removeEnvironmentScene,
  renameEnvironmentScene,
} from '../../core'
import {
  Button,
  Field,
  holdBackHeldKey,
  isComposingKey,
  isRepeatedEnter,
  Stack,
  useFocusOnOpen,
  useOpenerFocus,
} from '../design-system'

const SCENE_NAME_INPUT_ID = 'environment-scene-name'

export interface EnvironmentScenesProps {
  scenes: EnvironmentScene[]
  environment: EnvironmentState
  onEnvironmentChange: (next: EnvironmentState) => void
  dispatch: (command: ProjectCommand) => void
}

interface SaveSceneFormProps {
  environment: EnvironmentState
  dispatch: (command: ProjectCommand) => void
}

// The save form: a name for the current conditions, captured into a scene with a
// freshly generated id (the factories convention) and dispatched to the model.
function SaveSceneForm({ environment, dispatch }: SaveSceneFormProps): ReactElement {
  const [name, setName] = useState('')
  const isBlank = isBlankName(name)
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setName(event.target.value)
  }
  const handleSave = () => {
    if (isBlank) {
      return
    }
    const scene = captureEnvironmentScene(environment, {
      id: globalThis.crypto.randomUUID(),
      name: name.trim(),
    })
    dispatch(addEnvironmentScene(scene))
    setName('')
  }
  return (
    <Stack direction="horizontal">
      <Field htmlFor={SCENE_NAME_INPUT_ID} label="Scene name">
        <input id={SCENE_NAME_INPUT_ID} type="text" value={name} onChange={handleChange} />
      </Field>
      <Button type="button" onClick={handleSave} disabled={isBlank}>
        Save scene
      </Button>
    </Stack>
  )
}

function sceneRenameInputId(id: string): string {
  return `environment-scene-rename-${id}`
}

interface SceneRenameFormProps {
  scene: EnvironmentScene
  onCommit: (name: string) => void
  onCancel: () => void
}

// The inline rename editor for a saved scene: a text input pre-filled with the
// scene's current name. Enter (form submit) commits the draft; Escape abandons
// it and restores the row's normal Apply and Remove buttons.
function SceneRenameForm({ scene, onCommit, onCancel }: SceneRenameFormProps): ReactElement {
  const [draft, setDraft] = useState(scene.name)
  const inputId = sceneRenameInputId(scene.id)
  const inputRef = useFocusOnOpen()
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    onCommit(draft)
  }
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isRepeatedEnter(event)) {
      event.preventDefault()
    }
    // An Escape that cancels an input method candidate is not a cancel of the rename.
    if (event.key === 'Escape' && !isComposingKey(event)) {
      onCancel()
    }
  }
  return (
    <form onSubmit={handleSubmit}>
      <Field htmlFor={inputId} label={`Rename ${scene.name}`}>
        <input
          id={inputId}
          ref={inputRef}
          value={draft}
          onChange={(event: ChangeEvent<HTMLInputElement>) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
        />
      </Field>
      <Button type="submit" disabled={isBlankName(draft)}>
        Save name
      </Button>
    </form>
  )
}

interface SceneRowActionsProps {
  scene: EnvironmentScene
  onApply: () => void
  onRename: () => void
  onRemove: () => void
  renameButtonRef: Ref<HTMLButtonElement>
}

// The saved-scene row's actions: apply recalls the scene's when-and-weather,
// rename starts the inline editor, and remove drops the scene.
function SceneRowActions({
  scene,
  onApply,
  onRename,
  onRemove,
  renameButtonRef,
}: SceneRowActionsProps): ReactElement {
  return (
    <>
      <Button type="button" onClick={onApply}>
        Apply {scene.name}
      </Button>
      <Button type="button" ref={renameButtonRef} onClick={onRename} onKeyDown={holdBackHeldKey}>
        Rename {scene.name}
      </Button>
      <Button type="button" variant="destructive" onClick={onRemove}>
        Remove {scene.name}
      </Button>
    </>
  )
}

interface SceneRowProps {
  scene: EnvironmentScene
  environment: EnvironmentState
  onEnvironmentChange: (next: EnvironmentState) => void
  dispatch: (command: ProjectCommand) => void
}

// A saved scene: its name, the observation instant it captured, and the apply,
// rename, and remove actions. Rename swaps the row for an inline editor.
function SceneRow({
  scene,
  environment,
  onEnvironmentChange,
  dispatch,
}: SceneRowProps): ReactElement {
  const [renaming, setRenaming] = useState(false)
  const opener = useOpenerFocus<HTMLButtonElement>()
  const closeRename = () => {
    opener.giveBack()
    setRenaming(false)
  }
  const handleRenameCommit = (name: string) => {
    if (!isBlankName(name)) {
      dispatch(renameEnvironmentScene(scene.id, name.trim()))
    }
    closeRename()
  }
  if (renaming) {
    return (
      <li>
        <SceneRenameForm scene={scene} onCommit={handleRenameCommit} onCancel={closeRename} />
      </li>
    )
  }
  return (
    <li>
      <span>{scene.name}</span>
      <span>{formatObservationDateTime(parseObservationInstant(scene.observedAt))}</span>
      <SceneRowActions
        scene={scene}
        onApply={() => onEnvironmentChange(applyEnvironmentScene(environment, scene))}
        onRename={() => setRenaming(true)}
        onRemove={() => dispatch(removeEnvironmentScene(scene.id))}
        renameButtonRef={opener.ref}
      />
    </li>
  )
}

export function EnvironmentScenes({
  scenes,
  environment,
  onEnvironmentChange,
  dispatch,
}: EnvironmentScenesProps): ReactElement {
  return (
    <Stack>
      <SaveSceneForm environment={environment} dispatch={dispatch} />
      {scenes.length === 0 ? (
        <p>No saved scenes yet.</p>
      ) : (
        <ul>
          {scenes.map((scene) => (
            <SceneRow
              key={scene.id}
              scene={scene}
              environment={environment}
              onEnvironmentChange={onEnvironmentChange}
              dispatch={dispatch}
            />
          ))}
        </ul>
      )}
    </Stack>
  )
}
