import { useEffect, useState } from "react"
import type { Account } from "~shared/api"
import { getAccount, refreshAccount } from "~lib/account"
import { STORAGE_KEYS } from "~lib/constants"
import { watchStorage } from "~lib/storage"

/**
 * The signed-in account (null when signed out; undefined while loading), refreshed from the server
 * when the view opens and whenever it regains focus (after a checkout tab, for instance).
 */
export function useAccount(): Account | null | undefined {
  const [account, setAccount] = useState<Account | null | undefined>(undefined)
  useEffect(() => {
    getAccount().then(setAccount)
    void refreshAccount()
    const onFocus = () => void refreshAccount()
    window.addEventListener("focus", onFocus)
    const unwatch = watchStorage<Account | undefined>(STORAGE_KEYS.ACCOUNT, (value) =>
      setAccount(value ?? null)
    )
    return () => {
      window.removeEventListener("focus", onFocus)
      unwatch()
    }
  }, [])
  return account
}
