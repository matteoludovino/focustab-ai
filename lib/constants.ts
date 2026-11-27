import type { PomodoroSettings, FocusModeState } from "~lib/types"

export const STORAGE_KEYS = {
  TASKS: "focustab:tasks",
  NOTES: "focustab:notes",
  ACTIVE_NOTE: "focustab:active-note",
  THEME: "focustab:theme",
  POMODORO_SETTINGS: "focustab:pomodoro-settings",
  POMODORO_STATE: "focustab:pomodoro-state",
  AI_SETTINGS: "focustab:ai-settings",
  AI_LAST_RESULT: "focustab:ai-last-result",
  FOCUS_MODE: "focustab:focus-mode",
  PLAN: "focustab:plan"
} as const

export const DEFAULT_POMODORO_SETTINGS: PomodoroSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  cyclesBeforeLongBreak: 4
}

export const DEFAULT_FOCUS_MODE: FocusModeState = {
  enabled: false,
  blocklist: [
    "instagram.com",
    "twitter.com",
    "x.com",
    "tiktok.com",
    "facebook.com",
    "youtube.com"
  ]
}

// limites do plano gratuito, usados para gatilhos de upgrade
export const FREE_LIMITS = {
  maxTasks: 10,
  maxNotes: 3,
  maxBlocklistDomains: 6,
  aiEnabled: false
}

export const PRO_LIMITS = {
  maxTasks: Infinity,
  maxNotes: Infinity,
  maxBlocklistDomains: Infinity,
  aiEnabled: true
}
