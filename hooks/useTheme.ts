import { useCallback, useEffect, useState } from "react"
import { getStorage, setStorage, watchStorage } from "~lib/storage"
import { STORAGE_KEYS } from "~lib/constants"
import type { ThemeMode } from "~lib/types"

function applyTheme(mode: ThemeMode) {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches
  const isDark = mode === "dark" || (mode === "system" && prefersDark)
  document.documentElement.classList.toggle("dark", isDark)
}

export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>("system")

  useEffect(() => {
    getStorage<ThemeMode>(STORAGE_KEYS.THEME, "system").then((value) => {
      setTheme(value)
      applyTheme(value)
    })
    return watchStorage<ThemeMode>(STORAGE_KEYS.THEME, (value) => {
      setTheme(value)
      applyTheme(value)
    })
  }, [])

  const changeTheme = useCallback(async (mode: ThemeMode) => {
    setTheme(mode)
    applyTheme(mode)
    await setStorage(STORAGE_KEYS.THEME, mode)
  }, [])

  return { theme, changeTheme }
}
