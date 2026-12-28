import type { ReactElement } from 'react'
import {
  assignSurfacePaint,
  assignSurfaceTreatment,
  formatAssetReference,
  surfaceTint,
  tiledImageTreatment,
  type AssetReference,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { useTextureChoices } from '../../bridge'
import type { TextureItem } from '../../session'
import { UnknownOption } from '../design-system'
import { chooseTextureCommand } from './texture-choice'

export interface TexturePickerProps {
  surface: SurfaceRef
  treatment: SurfaceTreatment | undefined
  /** `undefined` means the texture listing is still loading. */
  textures: TextureItem[] | undefined
  /** Whether the surface shows several finishes, so that no choice is the present one. */
  showsSeveral?: boolean
  dispatch: (command: ProjectCommand) => void
}

const QUARTER_TURN_DEGREES = 90
const ROTATIONS = [0, QUARTER_TURN_DEGREES]

function chosenImage(treatment: SurfaceTreatment | undefined) {
  return treatment?.kind === 'tiled-image' ? treatment : undefined
}

interface RotationSelectProps {
  rotation: number
  onChange: (rotation: number) => void
}

function RotationSelect({ rotation, onChange }: RotationSelectProps): ReactElement {
  return (
    <label>
      Rotation
      <select value={rotation} onChange={(event) => onChange(Number(event.target.value))}>
        {ROTATIONS.map((degrees) => (
          <option key={degrees} value={degrees}>
            {`${degrees}°`}
          </option>
        ))}
        <UnknownOption
          value={String(rotation)}
          known={ROTATIONS.includes(rotation)}
          label={`${rotation}°`}
        />
      </select>
    </label>
  )
}

interface ChoiceRadioProps {
  label: string
  value: string
  checked: boolean
  onChoose?: () => void
}

function ChoiceRadio({ label, value, checked, onChoose }: ChoiceRadioProps): ReactElement {
  return (
    <label>
      <input
        type="radio"
        name="image-texture"
        value={value}
        checked={checked}
        readOnly={onChoose === undefined}
        onChange={onChoose}
      />
      {label}
    </label>
  )
}

interface TextureChoicesProps {
  /** `undefined` means the texture listing is still loading. */
  textures: TextureItem[] | undefined
  chosen: AssetReference | undefined
  onChoose: (texture: AssetReference) => void
}

function TextureChoices({ textures, chosen, onChoose }: TextureChoicesProps): ReactElement | null {
  if (textures === undefined) {
    return null
  }
  const chosenReference = chosen && formatAssetReference(chosen)
  const isListed = textures.some((item) => formatAssetReference(item.reference) === chosenReference)
  return (
    <>
      {/* Already applied, so there is nothing to choose: no onChoose. */}
      {chosen !== undefined && !isListed ? (
        <ChoiceRadio label="Unavailable image" value={formatAssetReference(chosen)} checked />
      ) : null}
      {textures.map((item) => {
        const reference = formatAssetReference(item.reference)
        return (
          <ChoiceRadio
            key={reference}
            label={item.name}
            value={reference}
            checked={chosenReference === reference}
            onChoose={() => onChoose(item.reference)}
          />
        )
      })}
    </>
  )
}

/** Pick an image texture, or no image, for the selected surface. */
export function TexturePicker({
  surface,
  treatment,
  textures,
  showsSeveral = false,
  dispatch,
}: TexturePickerProps): ReactElement {
  const image = chosenImage(treatment)
  const tint = surfaceTint(treatment)
  const assignRotation = (texture: AssetReference, rotation: number): void =>
    dispatch(assignSurfaceTreatment(surface, tiledImageTreatment(texture, { tint, rotation })))
  return (
    <fieldset>
      <legend>Image texture</legend>
      <ChoiceRadio
        label="No image"
        value=""
        checked={!showsSeveral && image === undefined}
        onChoose={() => dispatch(assignSurfacePaint(surface, tint))}
      />
      <TextureChoices
        textures={textures}
        chosen={image?.texture}
        onChoose={(texture) => {
          const command = chooseTextureCommand(surface, treatment, texture)
          if (command !== undefined) {
            dispatch(command)
          }
        }}
      />
      {image !== undefined ? (
        <RotationSelect
          rotation={image.rotation}
          onChange={(next) => assignRotation(image.texture, next)}
        />
      ) : null}
    </fieldset>
  )
}

/** The picker fed with the textures of the installed packs. */
export function InstalledTexturePicker(props: Omit<TexturePickerProps, 'textures'>): ReactElement {
  return <TexturePicker {...props} textures={useTextureChoices()} />
}
