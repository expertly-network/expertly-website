'use client';

import { Button } from '@/components/ui';
import type { MemberDto } from '@shared/member';

export function MobileCtaBar({
  member,
  isOwnProfile,
  onRequestConsultation,
}: {
  member: MemberDto;
  isOwnProfile: boolean;
  onRequestConsultation: () => void;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-line bg-bg-card px-4 py-3 min-[1024px]:hidden">
      <div className="min-w-0">
        {/* No fee here: member rates are private (2026-12-07). */}
        <div className="truncate text-sm font-semibold text-ink">{member.name}</div>
        <div className={`flex items-center gap-1.5 text-xs ${member.isAvailable ? 'text-accent' : 'text-ink-3'}`}>
          <span className={`h-1.5 w-1.5 flex-none rounded-full ${member.isAvailable ? 'bg-accent' : 'bg-ink-4'}`} />
          {member.isAvailable ? 'Available' : 'Currently unavailable'}
        </div>
      </div>
      {!isOwnProfile && (
        <Button onClick={onRequestConsultation} className="flex-none">
          Request Consultation
        </Button>
      )}
    </div>
  );
}
