import { useCallback, useEffect, useState } from "react"
import { getStorage, setStorage, updateStorage, watchStorage } from "~lib/storage"
import { STORAGE_KEYS, DEFAULT_POMODORO_SETTINGS } from "~lib/constants"
import {
  INITIAL_POMODORO,
  msLeft,
  pause as pauseTimer,
  start as startTimer
} from "~lib/pomodoro"
import type { PomodoroSettings, PomodoroState } from "~lib/types"

/** The timer as stored; the background keeps the alarm that ends each phase in step with it. */
export function usePomodoro() {
  const [settings, setSettings] = useState<PomodoroSettings>(DEFAULT_POMODORO_SETTINGS)
  const [state, setState] = useState<PomodoroState>(INITIAL_POMODORO)
  const [secondsLeft, setSecondsLeft] = useState(settings.focusMinutes * 60)

  useEffect(() => {
    getStorage(STORAGE_KEYS.POMODORO_SETTINGS, DEFAULT_POMODORO_SETTINGS).then(
      setSettings
    )
    getStorage(STORAGE_KEYS.POMODORO_STATE, INITIAL_POMODORO).then(setState)
    const unwatchSettings = watchStorage<PomodoroSettings>(
      STORAGE_KEYS.POMODORO_SETTINGS,
      setSettings
    )
    const unwatchState = watchStorage<PomodoroState>(
      STORAGE_KEYS.POMODORO_STATE,
      setState
    )
    return () => {
      unwatchSettings()
      unwatchState()
    }
  }, [])

  useEffect(() => {
    const tick = () =>
      setSecondsLeft(Math.round(msLeft(state, settings, Date.now()) / 1000))
    tick()
    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [state, settings])

  const start = useCallback(async () => {
    const latestSettings = await getStorage(
      STORAGE_KEYS.POMODORO_SETTINGS,
      DEFAULT_POMODORO_SETTINGS
    )
    await updateStorage(STORAGE_KEYS.POMODORO_STATE, INITIAL_POMODORO, (current) =>
      startTimer(current, latestSettings, Date.now())
    )
  }, [])

  const pause = useCallback(async () => {
    await updateStorage(STORAGE_KEYS.POMODORO_STATE, INITIAL_POMODORO, (current) =>
      pauseTimer(current, Date.now())
    )
  }, [])

  const reset = useCallback(
    () => setStorage(STORAGE_KEYS.POMODORO_STATE, INITIAL_POMODORO),
    []
  )

  return { settings, state, secondsLeft, start, pause, reset }
}
