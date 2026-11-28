export interface Task {
  id: string
  title: string
  done: boolean
  createdAt: number
}

export interface Note {
  id: string
  title: string
  content: string
  updatedAt: number
}

export type ThemeMode = "light" | "dark" | "system"

export type PomodoroPhase = "focus" | "shortBreak" | "longBreak"

export interface PomodoroSettings {
  focusMinutes: number
  shortBreakMinutes: number
  longBreakMinutes: number
  cyclesBeforeLongBreak: number
}

export interface PomodoroState {
  phase: PomodoroPhase
  /** When the running phase ends; null while stopped or paused. */
  endTimestamp: number | null
  /** Time left in a paused phase; null when it hasn't started (or older saved state). */
  remainingMs?: number | null
  isRunning: boolean
  cyclesCompleted: number
}

export interface AISettings {
  apiKey: string
  enabled: boolean
}

/** The latest summary or checklist made from a page. */
export interface AIResult {
  kind: "summary" | "checklist"
  pageTitle: string
  pageUrl: string
  /** The summary's points, or the checklist's tasks. */
  items: string[]
  /** Whether only the start of a long page was read. */
  truncated: boolean
  createdAt: number
}

export type PlanTier = "free" | "pro"

export interface FocusModeState {
  enabled: boolean
  blocklist: string[]
}
