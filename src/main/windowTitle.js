// Purrtect window-title helpers. Shared by the guardian (which tab is in front?)
// and the screenshot matcher (which window to capture?).
//
// Browsers put unread counts in tab titles, e.g. "(3) Discord | #general - Google Chrome".
// The count changes all the time, so it is removed before titles are compared.
export function cleanTitle(title) {
  return (title || '')
    .replace(/\(\d+\)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

// The app/site name a tab leads with: "(3) Discord | #general - Google Chrome" -> "discord".
// Using only this part means switching channels inside Discord does not count as leaving it.
// Returns '' when the title is empty.
export function tabKey(title) {
  return cleanTitle(title)
    .split(/ \| | - /)[0]
    .trim()
}
