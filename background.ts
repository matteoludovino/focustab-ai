import { getStorage, updateStorage } from "~lib/storage"
import {
  STORAGE_KEYS,
  DEFAULT_POMODORO_SETTINGS,
  DEFAULT_FOCUS_MODE,
  RETIRED_STORAGE_KEYS
} from "~lib/constants"
import { focusRules } from "~lib/focus"
import { finishPhase, hasEnded, INITIAL_POMODORO } from "~lib/pomodoro"
import type { PomodoroState } from "~lib/types"

/*
 * The service worker. It takes no messages: the pages only write state to storage, and the worker keeps
 * what Chrome must do in step with it (the alarm that ends a pomodoro phase, the focus mode's blocking
 * rule), on every change and again when the extension is installed or updated and when the browser
 * starts.
 */

const POMODORO_ALARM = "focustab-pomodoro"

// Pomodoro

async function syncPomodoroAlarm(state: PomodoroState): Promise<void> {
  if (state.isRunning && state.endTimestamp) {
    await chrome.alarms.create(POMODORO_ALARM, { when: state.endTimestamp })
  } else {
    await chrome.alarms.clear(POMODORO_ALARM)
  }
}

/** Ends the running phase if its time is up, and says so. */
async function finishPomodoroPhase(): Promise<void> {
  const settings = await getStorage(
    STORAGE_KEYS.POMODORO_SETTINGS,
    DEFAULT_POMODORO_SETTINGS
  )
  let finished: PomodoroState | null = null
  await updateStorage(STORAGE_KEYS.POMODORO_STATE, INITIAL_POMODORO, (current) => {
    const next = finishPhase(current, settings, Date.now())
    if (next !== current) finished = current
    return next
  })
  if (finished) notifyPhaseEnd(finished)
}

function notifyPhaseEnd(ended: PomodoroState): void {
  const focus = ended.phase === "focus"
  const icons = chrome.runtime.getManifest().icons as Record<string, string> | undefined
  chrome.notifications.create({
    type: "basic",
    iconUrl: chrome.runtime.getURL(icons?.["128"] ?? ""),
    title: focus ? "Foco concluído" : "Pausa concluída",
    message: focus ? "Hora de uma pausa. Respire um pouco." : "Vamos voltar ao foco?"
  })
}

/** After a restart the alarm may be gone: a phase that ended meanwhile is finished, others rescheduled. */
async function restorePomodoro(): Promise<void> {
  const state = await getStorage(STORAGE_KEYS.POMODORO_STATE, INITIAL_POMODORO)
  if (hasEnded(state, Date.now())) await finishPomodoroPhase()
  else await syncPomodoroAlarm(state)
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === POMODORO_ALARM) void finishPomodoroPhase()
})

// Focus mode (one rebuild at a time, each reading the latest state)

let focusSync: Promise<void> = Promise.resolve()

function syncFocusRules(): Promise<void> {
  focusSync = focusSync
    .then(async () => {
      const focus = await getStorage(STORAGE_KEYS.FOCUS_MODE, DEFAULT_FOCUS_MODE)
      const existing = await chrome.declarativeNetRequest.getDynamicRules()
      await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: existing.map((rule) => rule.id),
        addRules: focusRules(focus)
      })
    })
    .catch((error) =>
      console.error("focus mode: could not update the blocking rule", error)
    )
  return focusSync
}

// Wiring

function restore(): void {
  void syncFocusRules()
  void restorePomodoro()
}

chrome.runtime.onInstalled.addListener(() => {
  // What earlier versions kept and this one doesn't (among it, the user's own Anthropic key).
  void chrome.storage.local.remove(RETIRED_STORAGE_KEYS)
  restore()
})
chrome.runtime.onStartup.addListener(restore)
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return
  if (STORAGE_KEYS.FOCUS_MODE in changes) void syncFocusRules()
  const pomodoro = changes[STORAGE_KEYS.POMODORO_STATE]
  if (pomodoro)
    void syncPomodoroAlarm((pomodoro.newValue as PomodoroState) ?? INITIAL_POMODORO)
})
