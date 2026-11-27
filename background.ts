import { getStorage, setStorage } from "~lib/storage"
import {
  STORAGE_KEYS,
  DEFAULT_POMODORO_SETTINGS,
  DEFAULT_FOCUS_MODE
} from "~lib/constants"
import { blockableDomains } from "~lib/domains"
import type { RuntimeMessage } from "~lib/messages"
import type { PomodoroState } from "~lib/types"

const POMODORO_ALARM = "focustab-pomodoro"
const FOCUS_RULE_ID = 1

chrome.runtime.onMessage.addListener((message) => {
  handleMessage(message)
  return false
})

async function handleMessage(message: RuntimeMessage) {
  if (message?.type === "pomodoro:start") {
    await chrome.alarms.create(POMODORO_ALARM, {
      when: Date.now() + message.durationMs
    })
  }
  if (message?.type === "pomodoro:pause" || message?.type === "pomodoro:reset") {
    await chrome.alarms.clear(POMODORO_ALARM)
  }
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== POMODORO_ALARM) return

  const state = await getStorage<PomodoroState>(STORAGE_KEYS.POMODORO_STATE, {
    phase: "focus",
    endTimestamp: null,
    remainingMs: null,
    isRunning: false,
    cyclesCompleted: 0
  })
  const settings = await getStorage(
    STORAGE_KEYS.POMODORO_SETTINGS,
    DEFAULT_POMODORO_SETTINGS
  )

  const justFinishedFocus = state.phase === "focus"
  const cyclesCompleted = justFinishedFocus
    ? state.cyclesCompleted + 1
    : state.cyclesCompleted
  const nextPhase = justFinishedFocus
    ? cyclesCompleted % settings.cyclesBeforeLongBreak === 0
      ? "longBreak"
      : "shortBreak"
    : "focus"

  await setStorage<PomodoroState>(STORAGE_KEYS.POMODORO_STATE, {
    phase: nextPhase,
    endTimestamp: null,
    remainingMs: null,
    isRunning: false,
    cyclesCompleted
  })

  const icons = chrome.runtime.getManifest().icons as Record<string, string> | undefined
  chrome.notifications.create({
    type: "basic",
    iconUrl: chrome.runtime.getURL(icons?.["128"] ?? ""),
    title: justFinishedFocus ? "Foco concluído" : "Pausa concluída",
    message: justFinishedFocus
      ? "Hora de uma pausa. Respire um pouco."
      : "Vamos voltar ao foco?"
  })
})

/*
 * Focus mode. The stored state is the source of truth: the blocking rule is rebuilt from it whenever it
 * changes, and again when the extension is installed or updated and when the browser starts, so the rule
 * can't drift from what the user sees. Runs one at a time, each reading the latest state.
 */
let focusSync: Promise<void> = Promise.resolve()

function syncFocusRules(): Promise<void> {
  focusSync = focusSync
    .then(applyFocusRules)
    .catch((error) =>
      console.error("focus mode: could not update the blocking rule", error)
    )
  return focusSync
}

async function applyFocusRules(): Promise<void> {
  const focus = await getStorage(STORAGE_KEYS.FOCUS_MODE, DEFAULT_FOCUS_MODE)
  const domains = blockableDomains(focus.blocklist)
  const existing = await chrome.declarativeNetRequest.getDynamicRules()
  const addRules: chrome.declarativeNetRequest.Rule[] =
    focus.enabled && domains.length > 0
      ? [
          {
            id: FOCUS_RULE_ID,
            priority: 1,
            action: { type: chrome.declarativeNetRequest.RuleActionType.BLOCK },
            condition: {
              // Matches each domain and its subdomains.
              requestDomains: domains,
              resourceTypes: [chrome.declarativeNetRequest.ResourceType.MAIN_FRAME]
            }
          }
        ]
      : []
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existing.map((rule) => rule.id),
    addRules
  })
}

chrome.runtime.onInstalled.addListener(() => void syncFocusRules())
chrome.runtime.onStartup.addListener(() => void syncFocusRules())
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && STORAGE_KEYS.FOCUS_MODE in changes) void syncFocusRules()
})
