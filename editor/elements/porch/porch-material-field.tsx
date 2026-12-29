import type { ReactElement } from 'react'
import { builtinPorchMaterials, porchMaterialFor } from '../../../core'
import { Field, UnknownOption } from '../../design-system'

export interface PorchMaterialFieldProps {
  selectId: string
  label: string
  /** The stored id. Absent: the field shows "Wood". Not in the registry: the field shows one more option that names it. */
  material: string | undefined
  onChange: (id: string) => void
}

export function PorchMaterialField({
  selectId,
  label,
  material,
  onChange,
}: PorchMaterialFieldProps): ReactElement {
  const shown = material ?? porchMaterialFor(material).id
  const known = porchMaterialFor(shown).id === shown
  return (
    <Field htmlFor={selectId} label={label} hint={known ? undefined : 'Drawn as wood'}>
      <select id={selectId} value={shown} onChange={(event) => onChange(event.target.value)}>
        {Object.values(builtinPorchMaterials.entries).map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
        <UnknownOption value={shown} known={known} />
      </select>
    </Field>
  )
}
