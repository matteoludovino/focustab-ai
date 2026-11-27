import type { PomodoroPhase, PomodoroSettings, PomodoroState } from "~lib/types"

/** The timer's state machine. Pure: the hook and the background apply it to the stored state. */

export const INITIAL_POMODORO: PomodoroState = {
  phase: "focus",
  endTimestamp: null,
  remainingMs: null,
  isRunning: false,
  cyclesCompleted: 0
}

/** Alarms can fire a little early; a phase this close to its end counts as ended. */
const END_TOLERANCE_MS = 1000

export function phaseDurationMs(
  phase: PomodoroPhase,
  settings: PomodoroSettings
): number {
  const minutes =
    phase === "focus"
      ? settings.focusMinutes
      : phase === "shortBreak"
        ? settings.shortBreakMinutes
        : settings.longBreakMinutes
  return minutes * 60_000
}

/** Time left in the current phase, as shown. */
export function msLeft(
  state: PomodoroState,
  settings: PomodoroSettings,
  now: number
): number {
  if (state.isRunning && state.endTimestamp) return Math.max(0, state.endTimestamp - now)
  return state.remainingMs ?? phaseDurationMs(state.phase, settings)
}

/** Starts the phase, or resumes it where it was paused. */
export function start(
  state: PomodoroState,
  settings: PomodoroSettings,
  now: number
): PomodoroState {
  if (state.isRunning) return state
  const durationMs = state.remainingMs ?? phaseDurationMs(state.phase, settings)
  return { ...state, isRunning: true, endTimestamp: now + durationMs, remainingMs: null }
}

/** Stops the clock, keeping the time left. */
export function pause(state: PomodoroState, now: number): PomodoroState {
  if (!state.isRunning) return state
  const remainingMs = state.endTimestamp ? Math.max(0, state.endTimestamp - now) : null
  return { ...state, isRunning: false, endTimestamp: null, remainingMs }
}

export function hasEnded(state: PomodoroState, now: number): boolean {
  return (
    state.isRunning &&
    state.endTimestamp !== null &&
    state.endTimestamp <= now + END_TOLERANCE_MS
  )
}

/**
 * Moves an ended phase to the next one, stopped: focus to a break (a long one every
 * `cyclesBeforeLongBreak` focus phases), a break back to focus. A phase that hasn't ended is kept.
 */
export function finishPhase(
  state: PomodoroState,
  settings: PomodoroSettings,
  now: number
): PomodoroState {
  if (!hasEnded(state, now)) return state
  const finishedFocus = state.phase === "focus"
  const cyclesCompleted = finishedFocus
    ? state.cyclesCompleted + 1
    : state.cyclesCompleted
  const phase: PomodoroPhase = !finishedFocus
    ? "focus"
    : cyclesCompleted % settings.cyclesBeforeLongBreak === 0
      ? "longBreak"
      : "shortBreak"
  return {
    phase,
    isRunning: false,
    endTimestamp: null,
    remainingMs: null,
    cyclesCompleted
  }
}
