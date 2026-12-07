import { describe, expect, it } from 'vitest';
import type { MemberDto } from '@shared/member';
import {
  CONTACT_HIDDEN_MESSAGE,
  CONTACT_PRIVATE_MESSAGE,
  contactWithheldMessage,
  mayShareContact,
} from '../../../lib/members/contact-visibility';

const member = (contactVisible: boolean, contactHidden: boolean) =>
  ({ contactVisible, contactHidden }) as unknown as MemberDto;

describe('contactWithheldMessage', () => {
  it('explains the access rule when the details are only withheld from this viewer', () => {
    expect(contactWithheldMessage(member(false, false))).toBe(CONTACT_HIDDEN_MESSAGE);
  });
  it('says they are private when the member or an admin hid them', () => {
    expect(contactWithheldMessage(member(false, true))).toBe(CONTACT_PRIVATE_MESSAGE);
  });
});

describe('mayShareContact', () => {
  it('allows contact details in the PDF only when visible and not hidden', () => {
    expect(mayShareContact(member(true, false))).toBe(true);
    // The owner or an admin still sees hidden details, but their PDF must leave them out.
    expect(mayShareContact(member(true, true))).toBe(false);
    expect(mayShareContact(member(false, false))).toBe(false);
  });
});
