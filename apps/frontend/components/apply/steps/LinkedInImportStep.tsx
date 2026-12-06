'use client';

import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { StepActions } from '@/components/apply/StepActions';
import { ErrorBanner } from '@/components/auth/ErrorBanner';
import { ImportingLoader } from '@/components/apply/ImportingLoader';
import { LinkedInUrlGuide } from '@/components/apply/LinkedInUrlGuide';
import { PHONE_COUNTRY_CODES, type WizardFormState } from '@/components/apply/types';
import { importLinkedIn } from '@/lib/api/applications';
import { apiErrorMessage } from '@/lib/errors/api-error-message';
import { hasLinkedInIdentity, linkLinkedInIdentity } from '@/lib/auth/linkedin';
import { LINKEDIN_IMPORT_CONSENT_URL } from '@/lib/legal';

// Imports normalized profile data; fields it couldn't produce are left for manual entry.
export function LinkedInImportStep({
  form,
  update,
  saving,
  saveError,
  onNext,
}: {
  form: WizardFormState;
  update: (patch: Partial<WizardFormState>) => void;
  saving?: boolean;
  saveError?: string | null;
  // Accepts the just-imported patch since `form` may not be updated yet when this runs.
  onNext: (overrides?: Partial<WizardFormState>) => void;
}) {
  const [importing, setImporting] = useState(false);
  // Set once the real import response is in, so ImportingLoader knows to catch up to its last
  // stage instead of holding at normal pace — see handleLoaderReachedEnd for why navigation
  // itself waits on that, not on the fetch alone.
  const [importDone, setImportDone] = useState(false);
  const pendingAdvanceRef = useRef<Partial<WizardFormState> | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  // null = still checking. Connecting is optional (2026-12-05): applicants who signed up with
  // email can apply without it. A connected account confirms the profile is genuinely theirs and
  // shows reviewers a "LinkedIn connected" badge (docs/auth.md Part 1b).
  const [linkedinLinked, setLinkedinLinked] = useState<boolean | null>(null);
  const [linkPending, setLinkPending] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  // Two separate consents: connecting LinkedIn (linkedinLinked, above) verifies identity; this
  // checkbox is the applicant's consent to GrowXQ actually extracting bio/work-history/
  // education text from their public profile and displaying it on their member listing. Neither
  // implies the other: the import works from the pasted URL whether or not LinkedIn is connected,
  // and a connected applicant can still choose "Skip" to enter everything manually instead.
  const canImport = form.linkedinUrl.trim().length > 0 && form.linkedinImportConsent && !importing;
  // Stays busy through both the import and the parent's save-and-advance call.
  const busy = importing || Boolean(saving);

  // Only drives the optional connect row — actually reconciling linkedinImportConsent/photoUrl once a LinkedIn
  // identity is confirmed happens centrally in ApplicationWizard (see its comment), since
  // connecting LinkedIn's full-page redirect can land back on any step, not necessarily this one.
  useEffect(() => {
    let cancelled = false;
    hasLinkedInIdentity().then((linked) => {
      if (!cancelled) setLinkedinLinked(linked);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleConnect() {
    setLinkPending(true);
    setLinkError(null);
    const { error } = await linkLinkedInIdentity('/apply');
    if (error) {
      setLinkError(error);
      setLinkPending(false);
    }
    // On success, Supabase redirects the browser away — no further state to set.
  }

  // The loader calls this once it's visually caught up to its last stage — not the same moment
  // as the fetch resolving. A fast response would otherwise yank the loader away mid-sentence
  // (e.g. still on "Reading your education history…"); this way it always reads as finishing
  // its thought first, without holding up a genuinely slow response any further than it already
  // takes.
  function handleLoaderReachedEnd() {
    const pending = pendingAdvanceRef.current;
    if (!pending) return;
    onNext(pending);
    // From here, `busy` is carried by the parent's `saving` prop instead — resetting `importing`
    // now (rather than leaving it stuck true) means that if the parent's save fails, `busy` can
    // still drop back to false and this step shows the recoverable error state instead of holding
    // the loader up forever.
    setImporting(false);
  }

  async function handleContinue() {
    setImportError(null);
    setImporting(true);
    setImportDone(false);
    try {
      const result = await importLinkedIn({ linkedinUrl: form.linkedinUrl });
      const importedFields = new Set(form.importedFields);
      const patch: Partial<WizardFormState> = {};
      if (result.firstName) {
        patch.firstName = result.firstName;
        importedFields.add('firstName');
      }
      if (result.lastName) {
        patch.lastName = result.lastName;
        importedFields.add('lastName');
      }
      if (result.bio) {
        patch.bio = result.bio;
        importedFields.add('bio');
      }
      if (result.yearsOfExperience != null) {
        patch.yearsOfExperience = String(result.yearsOfExperience);
        importedFields.add('yearsOfExperience');
      }
      if (result.workExperiences?.length) {
        patch.workExperiences = result.workExperiences;
        importedFields.add('workExperiences');
      }
      if (result.educations?.length) {
        patch.educations = result.educations;
        importedFields.add('educations');
      }
      if (result.country) {
        patch.country = result.country;
        importedFields.add('country');
        // The scrape has no phone number to give us, but the country it does give us is enough
        // to default the WhatsApp/phone country code instead of leaving it on INITIAL_WIZARD_STATE's
        // '+1' regardless of where the applicant actually is.
        const dialCode = PHONE_COUNTRY_CODES.find((p) => p.country === result.country)?.code;
        if (dialCode) {
          patch.phoneCountryCode = dialCode;
          importedFields.add('phoneCountryCode');
        }
      }
      if (result.state) {
        patch.state = result.state;
        importedFields.add('state');
      }
      if (result.city) {
        patch.city = result.city;
        importedFields.add('city');
      }
      // The import already stored the LinkedIn photo (800px when it downloads) server-side,
      // replacing the current one — including the 100x100 picture saved at LinkedIn sign-in.
      if (result.storedPhotoUrl) {
        patch.photoUrl = result.storedPhotoUrl;
        importedFields.add('photoUrl');
      }
      // Set after update(), which would otherwise clear these same keys.
      update(patch);
      update({ importedFields });
      // Don't navigate yet — hand off to the loader and let handleLoaderReachedEnd do it once
      // the catch-up animation finishes. importing/busy stays true until then (or until this step
      // unmounts on advance), so the loader keeps rendering throughout.
      pendingAdvanceRef.current = { ...patch, importedFields };
      setImportDone(true);
    } catch (err) {
      setImportError(
        apiErrorMessage(err, 'Failed to import from LinkedIn — please try again.', {
          URL_INVALID: 'That doesn’t look like a LinkedIn profile URL. Please check it and try again.',
          LINKEDIN_IMPORT_TIMEOUT: 'LinkedIn took too long to respond. Please try again, or fill the form in manually.',
          LINKEDIN_IMPORT_FAILED:
            'We couldn’t import that LinkedIn profile. Please try again, or fill the form in manually.',
        })
      );
      setImporting(false);
    }
  }

  return (
    <div>
      <h2 className="text-heading text-ink">Your LinkedIn profile.</h2>
      <p className="mt-2 text-lede text-ink-3">
        Paste your LinkedIn profile link and we&apos;ll pre-fill what we can — you&apos;ll review and can edit
        everything before submitting. Skip this if you&apos;d rather add it manually in the next step.
      </p>

      {busy ? (
        <div className="mt-7 rounded-2xl border border-line bg-bg-alt">
          <ImportingLoader done={importDone} onReachedEnd={handleLoaderReachedEnd} />
        </div>
      ) : (
        <>
          <div className="mt-7 flex flex-col gap-5 rounded-2xl border border-line bg-bg-alt p-6">
            <LinkedInUrlGuide />

            <Input
              label="LinkedIn profile URL"
              name="linkedinUrl"
              type="url"
              placeholder="https://linkedin.com/in/your-name"
              highlight
              value={form.linkedinUrl}
              onChange={(e) => update({ linkedinUrl: e.target.value })}
            />

            <label className="flex cursor-pointer items-start gap-3 rounded-input border border-line bg-bg-card px-3.5 py-3 text-sm">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={form.linkedinImportConsent}
                onChange={(e) => update({ linkedinImportConsent: e.target.checked })}
              />
              <span className="text-ink-2">
                I consent to GrowXQ extracting my bio, work history, and education from this LinkedIn profile and
                displaying it on my member listing.{' '}
                <a
                  href={LINKEDIN_IMPORT_CONSENT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-accent underline hover:text-ink"
                  onClick={(e) => e.stopPropagation()}
                >
                  Learn more
                </a>
              </span>
            </label>
          </div>

          <LinkedInConnectRow
            linked={linkedinLinked}
            pending={linkPending}
            error={linkError}
            onConnect={handleConnect}
          />

          {(importError || saveError) && (
            <div className="mt-6">
              <ErrorBanner message={importError ?? saveError ?? null} />
            </div>
          )}

          <StepActions
            backHidden
            leftSlot={
              <button type="button" onClick={() => onNext()} className="text-sm font-medium text-ink-3 hover:text-ink">
                Skip — I&apos;ll fill this in manually →
              </button>
            }
            onNext={handleContinue}
            nextLabel="Continue"
            nextDisabled={!canImport}
          />
        </>
      )}
    </div>
  );
}

// Optional identity check under the import card: a connect button for applicants who signed up
// with email, a quiet confirmation for those already connected, nothing while still checking.
function LinkedInConnectRow({
  linked,
  pending,
  error,
  onConnect,
}: {
  linked: boolean | null;
  pending: boolean;
  error: string | null;
  onConnect: () => void;
}) {
  if (linked === null) return null;
  if (linked) {
    return (
      <p className="mt-4 flex items-center gap-2 text-sm text-ink-3">
        <Badge variant="success">LinkedIn connected</Badge>
        Your profile is verified as yours.
      </p>
    );
  }
  return (
    <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-line p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-medium text-ink">Connect your LinkedIn account (optional)</p>
        <p className="mt-1 text-sm text-ink-3">Confirms this profile is yours, which helps your application review.</p>
        {error && (
          <div className="mt-3">
            <ErrorBanner message={error} />
          </div>
        )}
      </div>
      <Button type="button" variant="secondary" size="sm" onClick={onConnect} disabled={pending} className="flex-none">
        {pending ? 'Redirecting…' : 'Connect LinkedIn'}
      </Button>
    </div>
  );
}
