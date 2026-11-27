import { blockableDomains } from "~lib/domains"
import type { FocusModeState } from "~lib/types"

export const FOCUS_RULE_ID = 1

/**
 * The blocking rules for a focus mode state: while it's on, one rule that blocks visits to every listed
 * domain and its subdomains; otherwise none. Entries that aren't valid domains are left out.
 */
export function focusRules(focus: FocusModeState): chrome.declarativeNetRequest.Rule[] {
  const domains = blockableDomains(focus.blocklist)
  if (!focus.enabled || domains.length === 0) return []
  return [
    {
      id: FOCUS_RULE_ID,
      priority: 1,
      action: { type: "block" as chrome.declarativeNetRequest.RuleActionType },
      condition: {
        requestDomains: domains,
        resourceTypes: ["main_frame" as chrome.declarativeNetRequest.ResourceType]
      }
    }
  ]
}
