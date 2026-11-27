const LABEL = /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/

/**
 * Turns what someone typed or pasted (a domain or a whole URL) into the hostname to block, or null if
 * it isn't one. "https://www.Reddit.com/r/x?y=1" becomes "reddit.com"; international names come out
 * in punycode, the form blocking rules expect.
 */
export function toBlockableDomain(input: string): string | null {
  const text = input.trim().toLowerCase()
  if (!text) return null
  let hostname: string
  try {
    hostname = new URL(/^[a-z][a-z\d+.-]*:\/\//.test(text) ? text : `https://${text}`)
      .hostname
  } catch {
    return null
  }
  hostname = hostname.replace(/\.$/, "").replace(/^www\./, "")
  const labels = hostname.split(".")
  const topLevel = labels[labels.length - 1] ?? ""
  const valid =
    labels.length >= 2 &&
    labels.every((label) => LABEL.test(label)) &&
    !/^\d+$/.test(topLevel)
  return valid ? hostname : null
}

/** The blocklist's valid domains, once each. */
export function blockableDomains(blocklist: string[]): string[] {
  const domains = blocklist
    .map(toBlockableDomain)
    .filter((domain): domain is string => domain !== null)
  return [...new Set(domains)]
}
