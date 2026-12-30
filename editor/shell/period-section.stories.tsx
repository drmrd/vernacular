import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, fn } from 'storybook/test'
import { createEmptyProject, createFloor, type PeriodId } from '../../core'
import {
  atInspectorContentWidth,
  expectPanelNotToScrollSideways,
} from '../elements/inspector-panel-width-story-support'
import { PeriodSection, type PeriodSectionProps } from './period-section'

const meta: Meta<typeof PeriodSection> = {
  title: 'Editor/PeriodSection',
  component: PeriodSection,
  tags: ['autodocs'],
  decorators: [atInspectorContentWidth],
  args: { dispatch: fn() },
}

export default meta

type Story = StoryObj<typeof PeriodSection>

function victorianHouse(periodOverride?: PeriodId): Pick<PeriodSectionProps, 'project' | 'floor'> {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'imperial',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const floor = createFloor('Ground', { id: 'ground' })
  if (periodOverride !== undefined) floor.periodOverride = periodOverride
  project.floors = [floor]
  return { project, floor }
}

function showsPeriods(floorValue: string): NonNullable<Story['play']> {
  return async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const group = within(screen.getByRole('group', { name: 'Building period' }))
    await expect(group.getByRole('combobox', { name: 'Project period' })).toHaveValue('victorian')
    await expect(group.getByRole('combobox', { name: 'Floor period' })).toHaveValue(floorValue)
    await expectPanelNotToScrollSideways(canvasElement)
  }
}

export const FloorInherits: Story = {
  args: victorianHouse(),
  play: showsPeriods(''),
}

export const FloorWithItsOwnPeriod: Story = {
  args: victorianHouse('edwardian'),
  play: showsPeriods('edwardian'),
}
