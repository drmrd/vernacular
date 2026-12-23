import type { Decorator } from '@storybook/react-vite'
import { createEmptyProject } from '../../core'
import { createEditorSession } from '../../session/testing'
import { withSession } from './element-inspector-story-support'

/** A session over an empty project, for the story of one part of an inspector on its own. */
export const inEditorSession: Decorator = withSession(
  createEditorSession(
    createEmptyProject({
      name: 'Sample plan',
      units: 'imperial',
      period: 'modern',
      appVersion: '0.0.0',
    }),
  ),
)
