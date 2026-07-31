import { useCallback, useEffect, useState } from "react"
import { getStorage, setStorage, watchStorage } from "~lib/storage"
import { STORAGE_KEYS, DEFAULT_POMODORO_SETTINGS } from "~lib/constants"
import type { PomodoroPhase, PomodoroSettings, PomodoroState } from "~lib/types"

const INITIAL_STATE: PomodoroState = {
  phase: "focus",
  endTimestamp: null,
  isRunning: false,
  cyclesCompleted: 0
}

function phaseDurationMs(phase: PomodoroPhase, settings: PomodoroSettings) {
  const minutes =
    phase === "focus"
      ? settings.focusMinutes
      : phase === "shortBreak"
        ? settings.shortBreakMinutes
        : settings.longBreakMinutes
  return minutes * 60 * 1000
}

export function usePomodoro() {
  const [settings, setSettings] = useState<PomodoroSettings>(DEFAULT_POMODORO_SETTINGS)
  const [state, setState] = useState<PomodoroState>(INITIAL_STATE)
  const [secondsLeft, setSecondsLeft] = useState(settings.focusMinutes * 60)

  useEffect(() => {
    getStorage(STORAGE_KEYS.POMODORO_SETTINGS, DEFAULT_POMODORO_SETTINGS).then(setSettings)
    getStorage(STORAGE_KEYS.POMODORO_STATE, INITIAL_STATE).then(setState)
    const unwatchSettings = watchStorage<PomodoroSettings>(
      STORAGE_KEYS.POMODORO_SETTINGS,
      setSettings
    )
    const unwatchState = watchStorage<PomodoroState>(STORAGE_KEYS.POMODORO_STATE, setState)
    return () => {
      unwatchSettings()
      unwatchState()
    }
  }, [])

  useEffect(() => {
    const tick = () => {
      if (state.isRunning && state.endTimestamp) {
        const diff = Math.max(0, Math.round((state.endTimestamp - Date.now()) / 1000))
        setSecondsLeft(diff)
      } else {
        setSecondsLeft(phaseDurationMs(state.phase, settings) / 1000)
      }
    }
    tick()
    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [state, settings])

  const start = useCallback(async () => {
    const durationMs = phaseDurationMs(state.phase, settings)
    const endTimestamp = Date.now() + durationMs
    const next: PomodoroState = { ...state, isRunning: true, endTimestamp }
    await setStorage(STORAGE_KEYS.POMODORO_STATE, next)
    chrome.runtime.sendMessage({
      type: "pomodoro:start",
      durationMs,
      phase: state.phase
    })
  }, [state, settings])

  const pause = useCallback(async () => {
    const next: PomodoroState = { ...state, isRunning: false, endTimestamp: null }
    await setStorage(STORAGE_KEYS.POMODORO_STATE, next)
    chrome.runtime.sendMessage({ type: "pomodoro:pause" })
  }, [state])

  const reset = useCallback(async () => {
    await setStorage(STORAGE_KEYS.POMODORO_STATE, INITIAL_STATE)
    chrome.runtime.sendMessage({ type: "pomodoro:reset" })
  }, [])

  return { settings, state, secondsLeft, start, pause, reset }
}
