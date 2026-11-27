import { useCallback, useEffect, useState } from "react"
import { getStorage, setStorage, watchStorage } from "~lib/storage"
import { STORAGE_KEYS, DEFAULT_FOCUS_MODE } from "~lib/constants"
import { toBlockableDomain } from "~lib/domains"
import type { FocusModeState } from "~lib/types"

/** Writes focus mode to storage; the background turns it into the blocking rule. */
async function updateFocus(change: (current: FocusModeState) => FocusModeState) {
  const current = await getStorage(STORAGE_KEYS.FOCUS_MODE, DEFAULT_FOCUS_MODE)
  await setStorage(STORAGE_KEYS.FOCUS_MODE, change(current))
}

export function useFocusMode() {
  const [focus, setFocus] = useState<FocusModeState>(DEFAULT_FOCUS_MODE)

  useEffect(() => {
    getStorage(STORAGE_KEYS.FOCUS_MODE, DEFAULT_FOCUS_MODE).then(setFocus)
    return watchStorage<FocusModeState>(STORAGE_KEYS.FOCUS_MODE, setFocus)
  }, [])

  const toggle = useCallback(
    () => updateFocus((current) => ({ ...current, enabled: !current.enabled })),
    []
  )

  /** Adds a domain or URL as typed; "invalid" if it isn't one. */
  const addDomain = useCallback(async (input: string): Promise<"added" | "invalid"> => {
    const domain = toBlockableDomain(input)
    if (!domain) return "invalid"
    await updateFocus((current) =>
      current.blocklist.includes(domain)
        ? current
        : { ...current, blocklist: [...current.blocklist, domain] }
    )
    return "added"
  }, [])

  const removeDomain = useCallback(
    (domain: string) =>
      updateFocus((current) => ({
        ...current,
        blocklist: current.blocklist.filter((d) => d !== domain)
      })),
    []
  )

  return { focus, toggle, addDomain, removeDomain }
}
