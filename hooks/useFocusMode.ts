import { useCallback, useEffect, useState } from "react"
import { getStorage, updateStorage, watchStorage } from "~lib/storage"
import { STORAGE_KEYS, DEFAULT_FOCUS_MODE } from "~lib/constants"
import { getPlanLimits } from "~lib/account"
import { toBlockableDomain } from "~lib/domains"
import type { FocusModeState } from "~lib/types"

/** Writes focus mode to storage; the background turns it into the blocking rule. */
function updateFocus(change: (current: FocusModeState) => FocusModeState) {
  return updateStorage(STORAGE_KEYS.FOCUS_MODE, DEFAULT_FOCUS_MODE, change)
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

  /**
   * Adds a domain or URL as typed: "invalid" if it isn't one, "limit" if the plan's number of sites
   * is reached.
   */
  const addDomain = useCallback(
    async (input: string): Promise<"added" | "invalid" | "limit"> => {
      const domain = toBlockableDomain(input)
      if (!domain) return "invalid"
      const { maxBlocklistDomains } = await getPlanLimits()
      let full = false
      await updateFocus((current) => {
        if (current.blocklist.includes(domain)) return current
        full = current.blocklist.length >= maxBlocklistDomains
        return full ? current : { ...current, blocklist: [...current.blocklist, domain] }
      })
      return full ? "limit" : "added"
    },
    []
  )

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
