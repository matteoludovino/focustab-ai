import { describe, expect, it } from "vitest"
import { focusRules } from "~lib/focus"

describe("focusRules", () => {
  it("is one rule blocking the listed domains while focus mode is on", () => {
    expect(
      focusRules({ enabled: true, blocklist: ["x.com", "bad entry", "www.tiktok.com"] })
    ).toEqual([
      {
        id: 1,
        priority: 1,
        action: { type: "block" },
        condition: {
          requestDomains: ["x.com", "tiktok.com"],
          resourceTypes: ["main_frame"]
        }
      }
    ])
  })

  it("is nothing while off, or with nothing to block", () => {
    expect(focusRules({ enabled: false, blocklist: ["x.com"] })).toEqual([])
    expect(focusRules({ enabled: true, blocklist: [] })).toEqual([])
    expect(focusRules({ enabled: true, blocklist: ["bad entry"] })).toEqual([])
  })
})
