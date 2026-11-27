import { describe, expect, it } from "vitest"
import { blockableDomains, toBlockableDomain } from "~lib/domains"

describe("toBlockableDomain", () => {
  it.each([
    ["instagram.com", "instagram.com"],
    ["  YouTube.com ", "youtube.com"],
    ["www.reddit.com", "reddit.com"],
    ["https://www.reddit.com/r/programming?sort=new", "reddit.com"],
    ["http://news.ycombinator.com:8080/item", "news.ycombinator.com"],
    ["example.co.uk.", "example.co.uk"],
    ["café.com", "xn--caf-dma.com"]
  ])("%s → %s", (input, domain) => {
    expect(toBlockableDomain(input)).toBe(domain)
  })

  it.each([
    "",
    "   ",
    "localhost",
    "not a domain",
    "-bad.com",
    "192.168.0.1",
    "https://"
  ])("refuses %j", (input) => {
    expect(toBlockableDomain(input)).toBeNull()
  })
})

describe("blockableDomains", () => {
  it("keeps valid domains once each", () => {
    expect(
      blockableDomains(["x.com", "https://x.com/home", "nope", "tiktok.com"])
    ).toEqual(["x.com", "tiktok.com"])
  })
})
