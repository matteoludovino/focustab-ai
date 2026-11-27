import { describe, expect, it } from "vitest"
import { DEFAULT_POMODORO_SETTINGS as settings } from "~lib/constants"
import { finishPhase, INITIAL_POMODORO, msLeft, pause, start } from "~lib/pomodoro"
import type { PomodoroState } from "~lib/types"

const MINUTE = 60_000

describe("pomodoro", () => {
  it("starts a phase at its full length", () => {
    const running = start(INITIAL_POMODORO, settings, 0)
    expect(running).toMatchObject({ isRunning: true, endTimestamp: 25 * MINUTE })
    expect(msLeft(running, settings, 10 * MINUTE)).toBe(15 * MINUTE)
  })

  it("pauses keeping the time left, and resumes from it", () => {
    const paused = pause(start(INITIAL_POMODORO, settings, 0), 10 * MINUTE)
    expect(paused).toMatchObject({
      isRunning: false,
      endTimestamp: null,
      remainingMs: 15 * MINUTE
    })
    expect(msLeft(paused, settings, 99 * MINUTE)).toBe(15 * MINUTE)

    const resumed = start(paused, settings, 100 * MINUTE)
    expect(resumed).toMatchObject({ endTimestamp: 115 * MINUTE, remainingMs: null })
  })

  it("ignores starting what runs and pausing what's stopped", () => {
    const running = start(INITIAL_POMODORO, settings, 0)
    expect(start(running, settings, 5 * MINUTE)).toBe(running)
    expect(pause(INITIAL_POMODORO, 0)).toBe(INITIAL_POMODORO)
  })

  it("finishes a phase only once its time is up", () => {
    const running = start(INITIAL_POMODORO, settings, 0)
    expect(finishPhase(running, settings, 20 * MINUTE)).toBe(running)
    expect(finishPhase(INITIAL_POMODORO, settings, 99 * MINUTE)).toBe(INITIAL_POMODORO)
    expect(finishPhase(running, settings, 25 * MINUTE - 500)).toMatchObject({
      phase: "shortBreak"
    })
  })

  it("alternates focus and breaks, with a long break every fourth focus", () => {
    let state: PomodoroState = INITIAL_POMODORO
    const phases: string[] = []
    let now = 0
    for (let i = 0; i < 8; i++) {
      state = start(state, settings, now)
      now = state.endTimestamp!
      state = finishPhase(state, settings, now)
      phases.push(state.phase)
    }
    expect(phases).toEqual([
      "shortBreak",
      "focus",
      "shortBreak",
      "focus",
      "shortBreak",
      "focus",
      "longBreak",
      "focus"
    ])
    expect(state).toMatchObject({ cyclesCompleted: 4, isRunning: false })
  })
})
