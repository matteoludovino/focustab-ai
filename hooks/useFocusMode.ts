import { useCallback, useEffect, useState } from "react"
import { getStorage, setStorage, watchStorage } from "~lib/storage"
import { STORAGE_KEYS, DEFAULT_FOCUS_MODE } from "~lib/constants"
import type { FocusModeState } from "~lib/types"

/** Focus mode lives in storage; the background turns it into the blocking rule. */
export function useFocusMode() {
  const [focus, setFocus] = useState<FocusModeState>(DEFAULT_FOCUS_MODE)

  useEffect(() => {
    getStorage(STORAGE_KEYS.FOCUS_MODE, DEFAULT_FOCUS_MODE).then(setFocus)
    return watchStorage<FocusModeState>(STORAGE_KEYS.FOCUS_MODE, setFocus)
  }, [])

  const toggle = useCallback(async () => {
    const next = { ...focus, enabled: !focus.enabled }
    await setStorage(STORAGE_KEYS.FOCUS_MODE, next)
  }, [focus])

  const updateBlocklist = useCallback(
    async (blocklist: string[]) => {
      const next = { ...focus, blocklist }
      await setStorage(STORAGE_KEYS.FOCUS_MODE, next)
    },
    [focus]
  )

  return { focus, toggle, updateBlocklist }
}
