// What everyone but the owner and admins sees in place of a confidential engagement's client (the
// API substitutes it server-side; the real name is never sent). Same text as the backend's
// CONFIDENTIAL_CLIENT_LABEL (apps/backend/src/members/member-sections.ts).
export const CONFIDENTIAL_CLIENT_LABEL = 'Confidential client';

/** True when the viewer is being shown a confidential engagement's real client name (owner / admin). */
export function seesConfidentialName(engagement: { isConfidential?: boolean; clientName?: string | null }): boolean {
  return (
    engagement.isConfidential === true && !!engagement.clientName && engagement.clientName !== CONFIDENTIAL_CLIENT_LABEL
  );
}

type EngagementLineInput = {
  title: string;
  year?: number | null;
  isConfidential?: boolean;
  clientName?: string | null;
};

/**
 * One key engagement as a line: "2023 · Engagement · Client" — year first, then the work, then the
 * client. The client is optional and simply left out when there is none (an entry is never labelled
 * "Confidential client" without a client behind it). A confidential client reads "Confidential
 * client" for every viewer, the owner and admins included (they still get the real name in the edit
 * form and the admin verification screen). Used by the profile page and the profile PDF.
 */
export function engagementLine(engagement: EngagementLineInput): string {
  const name = engagement.clientName?.trim() || null;
  const client = name && engagement.isConfidential === true ? CONFIDENTIAL_CLIENT_LABEL : name;
  return [engagement.year, engagement.title, client].filter(Boolean).join(' · ');
}
