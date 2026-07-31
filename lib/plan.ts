import { getStorage } from "~lib/storage"
import { STORAGE_KEYS, FREE_LIMITS, PRO_LIMITS } from "~lib/constants"
import type { PlanTier } from "~lib/types"

export async function getPlan(): Promise<PlanTier> {
  return getStorage<PlanTier>(STORAGE_KEYS.PLAN, "free")
}

export async function getPlanLimits() {
  const plan = await getPlan()
  return plan === "pro" ? PRO_LIMITS : FREE_LIMITS
}
