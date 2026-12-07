// Member consultation rates are private (legal advice, 2026-12-07): they are collected and stored
// but never shown. Where a visitor would look for a price, the profile says this instead — it
// matches the User Agreement (engagement terms are agreed directly between user and member).
export function engagementTermsNote(firstName: string): string {
  return `Scope and fees are agreed directly with ${firstName}.`;
}
