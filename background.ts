import { getStorage, setStorage } from "~lib/storage"
import { STORAGE_KEYS, DEFAULT_POMODORO_SETTINGS } from "~lib/constants"
import type { PomodoroState } from "~lib/types"

const POMODORO_ALARM = "focustab-pomodoro"
const FOCUS_RULE_ID_BASE = 1000

chrome.runtime.onMessage.addListener((message) => {
  handleMessage(message)
  return false
})

async function handleMessage(message: any) {
  if (message?.type === "pomodoro:start") {
    await chrome.alarms.create(POMODORO_ALARM, {
      when: Date.now() + message.durationMs
    })
  }
  if (message?.type === "pomodoro:pause" || message?.type === "pomodoro:reset") {
    await chrome.alarms.clear(POMODORO_ALARM)
  }
  if (message?.type === "focus:toggle") {
    await applyFocusRules(message.enabled, message.blocklist)
  }
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== POMODORO_ALARM) return

  const state = await getStorage<PomodoroState>(STORAGE_KEYS.POMODORO_STATE, {
    phase: "focus",
    endTimestamp: null,
    isRunning: false,
    cyclesCompleted: 0
  })
  const settings = await getStorage(STORAGE_KEYS.POMODORO_SETTINGS, DEFAULT_POMODORO_SETTINGS)

  const justFinishedFocus = state.phase === "focus"
  const cyclesCompleted = justFinishedFocus ? state.cyclesCompleted + 1 : state.cyclesCompleted
  const nextPhase = justFinishedFocus
    ? cyclesCompleted % settings.cyclesBeforeLongBreak === 0
      ? "longBreak"
      : "shortBreak"
    : "focus"

  await setStorage(STORAGE_KEYS.POMODORO_STATE, {
    phase: nextPhase,
    endTimestamp: null,
    isRunning: false,
    cyclesCompleted
  })

  chrome.notifications.create({
    type: "basic",
    iconUrl: "icon.png",
    title: justFinishedFocus ? "Foco concluído" : "Pausa concluída",
    message: justFinishedFocus
      ? "Hora de uma pausa. Respire um pouco."
      : "Vamos voltar ao foco?"
  })
})

async function applyFocusRules(enabled: boolean, blocklist: string[]) {
  const existing = await chrome.declarativeNetRequest.getDynamicRules()
  const removeRuleIds = existing.map((r) => r.id)

  if (!enabled) {
    await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds })
    return
  }

  const addRules = blocklist.map((domain, index) => ({
    id: FOCUS_RULE_ID_BASE + index,
    priority: 1,
    action: { type: "block" as const },
    condition: {
      urlFilter: `||${domain}`,
      resourceTypes: ["main_frame" as const]
    }
  }))

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds,
    addRules
  })
}
