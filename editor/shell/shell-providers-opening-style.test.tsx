import { describe, it, expect, afterEach } from 'vitest'
import { render, cleanup, act } from '@testing-library/react'
import type { ReactElement } from 'react'
import { useEnvironmentSession } from '../../bridge'
import { createSettingsService, type SettingsService } from '../../session'
import { createEditorSession, InMemorySettingsPort } from '../../session/testing'
import {
  DEFAULT_ENVIRONMENT_STATE,
  createEmptyProject,
  createFloor,
  type ViewStyle,
} from '../../core'
import { OPEN_IN_DRAFTING_SETTING } from '../environment/open-in-drafting-setting'
import { FLOOR_ID, shellProvidersAround } from './shell-settings-test-support'

afterEach(cleanup)

type Session = ReturnType<typeof createEditorSession>

function sessionWithOneFloor(): Session {
  const project = createEmptyProject({
    name: 'Test',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: FLOOR_ID })]
  return createEditorSession(project)
}

/** A settings service whose port holds the open in drafting setting as `stored`, or nothing for `undefined`. */
function serviceHolding(stored: boolean | undefined): SettingsService {
  const port = new InMemorySettingsPort()
  if (stored !== undefined) {
    port.write(OPEN_IN_DRAFTING_SETTING.name, stored)
  }
  return createSettingsService(port)
}

/** Reports the style the shell's environment session holds to the caller instead of rendering it. */
function StyleProbe({ onStyle }: { onStyle: (style: ViewStyle) => void }) {
  onStyle(useEnvironmentSession().environment.style)
  return null
}

/** Hands the environment session's setter to the caller. */
function StyleSwitch({ onSwitch }: { onSwitch: (to: (style: ViewStyle) => void) => void }) {
  const { environment, setEnvironment } = useEnvironmentSession()
  onSwitch((style) => setEnvironment({ ...environment, style }))
  return null
}

function shellOpenedWith(
  session: Session,
  service: SettingsService,
  onStyle: (style: ViewStyle) => void,
): ReactElement {
  return shellProvidersAround(session, <StyleProbe onStyle={onStyle} />, service)
}

describe('ShellProviders opening style', () => {
  it('opens the environment in drafting when the device setting asks for it', () => {
    let style: ViewStyle | undefined

    render(shellOpenedWith(sessionWithOneFloor(), serviceHolding(true), (value) => (style = value)))

    expect(style).toBe('drafting')
  })

  it('opens the environment in the default style when the device setting is unset', () => {
    let style: ViewStyle | undefined

    render(
      shellOpenedWith(sessionWithOneFloor(), serviceHolding(undefined), (value) => (style = value)),
    )

    expect(style).toBe(DEFAULT_ENVIRONMENT_STATE.style)
  })

  it('writes nothing about the style to the project when it opens in drafting', () => {
    const session = sessionWithOneFloor()
    const before = structuredClone(session.getProject())

    render(shellOpenedWith(session, serviceHolding(true), () => undefined))

    expect(session.getProject()).toEqual(before)
  })

  it('keeps the style the open view is in when the device setting changes later', () => {
    let style: ViewStyle | undefined
    let switchTo: (style: ViewStyle) => void = () => undefined
    const service = serviceHolding(true)
    const probes = (
      <>
        <StyleProbe onStyle={(value) => (style = value)} />
        <StyleSwitch onSwitch={(to) => (switchTo = to)} />
      </>
    )
    render(shellProvidersAround(sessionWithOneFloor(), probes, service))
    act(() => switchTo('daylight'))

    act(() => service.set(OPEN_IN_DRAFTING_SETTING, true))

    expect(style).toBe('daylight')
  })
})
