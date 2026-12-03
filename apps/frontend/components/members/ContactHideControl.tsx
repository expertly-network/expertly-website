'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Switch } from '@/components/ui';
import { apiErrorMessage } from '@/lib/errors/api-error-message';
import { updateMember } from '@/lib/api/members';
import type { MemberDto } from '@shared/member';

// Owner-only, on the Contact tab: the member's own "hide my contact details" switch (applies at
// once, PATCH /v1/members/:id contactHidden). An admin's hide is a separate switch the member can't
// change, so when it's on we say so instead of pretending the member's switch controls it.
export function ContactHideControl({ member }: { member: MemberDto }) {
  const router = useRouter();
  const byAdmin = member.contactHiding?.byAdmin ?? false;
  const [hidden, setHidden] = useState(member.contactHiding?.byMember ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(next: boolean) {
    setHidden(next); // optimistic; reverted on failure
    setSaving(true);
    setError(null);
    try {
      const saved = await updateMember(member.id, { contactHidden: next });
      setHidden(saved.contactHiding?.byMember ?? next);
      router.refresh();
    } catch (err) {
      setHidden(!next);
      setError(apiErrorMessage(err, 'Could not update your contact settings — please try again.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mb-4 rounded-panel border border-line bg-bg-alt px-4 py-2">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-profile-item font-semibold text-ink">Hide my contact details</p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-3">
            {hidden || byAdmin
              ? 'Your email, phone and LinkedIn are visible only to you and GrowXQ admins. Your website stays visible.'
              : 'Your email, phone and LinkedIn are shown to members and to clients who request a consultation.'}
          </p>
        </div>
        <Switch
          checked={hidden}
          onChange={(next) => void change(next)}
          label="Hide my contact details"
          disabled={saving}
        />
      </div>
      {byAdmin && (
        <p className="mb-1.5 mt-1 text-xs leading-relaxed text-warn">
          GrowXQ has hidden your contact details{hidden ? ' too' : ''}. They stay hidden until our team shows them again
          — write to ask@growxq.com if you have questions.
        </p>
      )}
      {error && (
        <p role="alert" className="mb-1.5 mt-1 text-xs text-error">
          {error}
        </p>
      )}
    </div>
  );
}
