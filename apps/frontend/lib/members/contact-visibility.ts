import type { MemberDto } from '@shared/member';

// The API withholds a member's direct contact details (contactEmail, workEmail, contactPhone,
// linkedinUrl — returned as null) from viewers who aren't the owner, an admin, an active member, or
// a client with a consultation request to this member, and says so with `contactVisible: false`.
// Since 2026-12-02 the member or an admin can also hide them from everyone (`contactHidden`); then
// only the owner and admins get them. Shared by the profile's Contact tab and the profile PDF so both
// explain the gap the same way.

export const CONTACT_HIDDEN_MESSAGE =
  'Contact details are hidden at the Member’s discretion. Request Consultation to get their contact information.';

/** For viewers when the member or an admin hid the details. Neutral: it doesn't say who hid them. */
export const CONTACT_PRIVATE_MESSAGE =
  "This member's contact details aren't shared on their profile. Request a consultation to get in touch.";

/** False when the API withheld the direct contact fields from this viewer. */
export function isContactVisible(member: MemberDto): boolean {
  return member.contactVisible;
}

/** The notice a viewer sees in place of withheld contact details. */
export function contactWithheldMessage(member: MemberDto): string {
  return member.contactHidden ? CONTACT_PRIVATE_MESSAGE : CONTACT_HIDDEN_MESSAGE;
}

/**
 * Whether direct contact details may appear in something that leaves the page, like the profile PDF.
 * The owner and admins still receive hidden details from the API, but a PDF they download can be
 * passed on, so it leaves them out while they're hidden.
 */
export function mayShareContact(member: MemberDto): boolean {
  return member.contactVisible && !member.contactHidden;
}
