import type { LegalDoc } from './types';

// From "GrowXQ - Cookie_Policy.pdf" (version 1.0). Amended in place on 2026-12-08, still as version 1.0
// (pre-launch, so no new consent_policies row): the analytics tools named, the consent choices and an
// itemized cookie list, matched to what the site does (lib/analytics/).
export const COOKIE_POLICY: LegalDoc = {
  slug: 'cookies',
  label: 'Cookie Policy',
  title: 'GrowXQ Cookie & Consent Preferences Policy',
  description: 'How GrowXQ uses cookies and similar technologies, and how you can control them.',
  intro: [
    {
      kind: 'p',
      text: 'This Cookie & Consent Preferences Policy ("Cookie Policy") explains how GrowXQ ("Platform," "we," "us") uses cookies and similar tracking technologies on our website and related services, and how you can control them. This Cookie Policy should be read together with our Privacy Policy and our User & Member Agreement, and is incorporated into both by reference.',
    },
  ],
  sections: [
    {
      number: '1',
      title: 'What are cookies and similar technologies?',
      blocks: [
        {
          kind: 'p',
          text: 'Cookies are small text files placed on your device when you visit a website. We and our service providers may also use similar technologies, including web beacons, pixels, and locally stored data (collectively, together with cookies, “Cookies”), which serve a similar purpose.',
        },
      ],
    },
    {
      number: '2',
      title: 'Categories of Cookies we use',
      blocks: [
        {
          kind: 'p',
          text: 'We categorize Cookies as follows. The specific third-party tools we use within each category are identified in the table below.',
        },
        {
          kind: 'table',
          head: ['Category', 'Purpose', 'Examples', 'Typical duration', 'Consent required?'],
          rows: [
            [
              'Strictly necessary',
              'Enable core functionality such as logging in, maintaining a session, remembering security settings, and preventing fraud',
              'Session/authentication tokens, load-balancing cookies, CSRF-protection tokens, your cookie choice (growxq_consent, 6 months)',
              'Session to a few hours',
              'No',
            ],
            [
              'Functional',
              'Remember your preferences, such as language or display settings, to improve your experience',
              'Preference and settings cookies',
              'Up to 1 year',
              'Yes',
            ],
            [
              'Analytics / performance',
              'Help us understand how the Platform is used, so we can measure and improve performance',
              'Google Analytics 4 (via Google Tag Manager), provided by Google LLC; Microsoft Clarity (session recordings and heatmaps of how pages are used, with text and form inputs masked), provided by Microsoft Corporation',
              'Up to 2 years',
              'Yes',
            ],
            [
              'Marketing / targeting',
              'Measure the effectiveness of communications and, where used, tailor content across sessions',
              '[to be finalized if marketing/advertising tools are adopted]',
              'Up to 2 years',
              'Yes',
            ],
            [
              'Unclassified',
              'Cookies we have not yet fully categorized. We review and reclassify these on an ongoing basis as we confirm their purpose with the relevant provider',
              '[none at present]',
              'Varies',
              'Yes',
            ],
          ],
        },
        {
          kind: 'p',
          text: '“Strictly necessary” Cookies do not require your consent because the Platform cannot function properly without them. All other categories are only set with your consent, as described in Section 4.',
        },
        {
          kind: 'p',
          text: 'The specific Cookies in use, their providers and how long they last:',
        },
        {
          kind: 'table',
          head: ['Cookie', 'Provider', 'Purpose', 'Duration', 'Category'],
          rows: [
            [
              'sb-…-auth-token',
              'GrowXQ (Supabase)',
              'Keeps you signed in',
              'Up to 400 days, or until you sign out',
              'Strictly necessary',
            ],
            ['growxq_consent', 'GrowXQ', 'Remembers your cookie choice', '6 months', 'Strictly necessary'],
            [
              'growxq_coupon',
              'GrowXQ',
              'Remembers an invitation code from a link you followed, through sign-in',
              '30 days',
              'Strictly necessary',
            ],
            [
              '_ga, _ga_<id>',
              'Google LLC (Google Analytics)',
              'Distinguishes visits and sessions',
              '2 years',
              'Analytics / performance',
            ],
            [
              '_clck, _clsk',
              'Microsoft Corporation (Clarity)',
              'Groups page views into a session for recordings and heatmaps',
              '1 year; 1 day',
              'Analytics / performance',
            ],
            [
              'MUID, CLID, ANONCHK, SM, MR',
              'Microsoft Corporation (set on its own domains while Clarity runs)',
              'Identifies the browser to Clarity across visits',
              'Up to 13 months',
              'Analytics / performance',
            ],
          ],
        },
      ],
    },
    {
      number: '3',
      title: 'Third-party Cookies',
      blocks: [
        {
          kind: 'p',
          text: "Some Cookies may be placed by third parties who provide services to us, such as analytics providers, payment processors, or embedded content providers (for example, maps or video players). These third parties may use Cookies to collect information about your use of the Platform and other websites. We do not control these third-party Cookies; please refer to each provider's own privacy and cookie policies for further information. Any such providers will be named in Section 2 once selected.",
        },
      ],
    },
    {
      number: '4',
      title: 'How we obtain your consent',
      blocks: [
        {
          kind: 'p',
          text: 'Where a Cookie is not strictly necessary, we will ask for your consent before it is set, using a consent banner or preference center presented on your first visit to the Platform. You may:',
        },
        {
          kind: 'list',
          marker: 'bullet',
          items: ['**Accept** – allow Analytics Cookies', '**Reject** – decline them'],
        },
        {
          kind: 'p',
          text: 'Analytics is currently the only optional category we use, so these two choices cover every optional Cookie. If we add another optional category, we will offer a separate choice for each. If your browser sends a Global Privacy Control signal, we treat it as a rejection and do not ask.',
        },
        {
          kind: 'p',
          text: 'No non-essential Cookie will be set before you make a choice. Consent is captured and recorded per category, and no category is pre-selected on your behalf.',
        },
      ],
    },
    {
      number: '5',
      title: 'Managing your preferences',
      blocks: [
        { kind: 'p', text: 'You can change or withdraw your consent at any time by:' },
        {
          kind: 'list',
          marker: 'bullet',
          items: [
            'Reopening the cookie preference center, typically available via a link in the website footer',
            'Adjusting your browser settings to block or delete Cookies (this may affect functionality of the Platform)',
            'Using any applicable device- or browser-level “do not track” or global privacy control signals we are able to detect',
          ],
        },
        {
          kind: 'p',
          text: 'Withdrawing consent does not affect the lawfulness of any processing carried out before withdrawal.',
        },
      ],
    },
    {
      number: '6',
      title: 'Data protection',
      blocks: [
        {
          kind: 'p',
          text: 'Where Cookies involve the processing of personal data, such processing is carried out in accordance with our Privacy Policy and applicable data protection law, including the Digital Personal Data Protection Act, 2023 and, where applicable, the GDPR and other equivalent data protection laws referenced in our Privacy Policy.',
        },
      ],
    },
    {
      number: '7',
      title: 'Changes to this Policy',
      blocks: [
        {
          kind: 'p',
          text: 'We may update this Cookie Policy from time to time, including to reflect changes in the Cookies or tracking technologies we use. Material changes will be communicated as described in our User Agreement, and the “Last Updated” date above will be revised accordingly.',
        },
      ],
    },
    {
      number: '8',
      title: 'Contact us',
      blocks: [
        {
          kind: 'p',
          text: 'If you have questions about this Cookie Policy or wish to exercise any of your rights regarding Cookies, contact us at:',
        },
        { kind: 'p', text: '**email:** privacy@growxq.com' },
      ],
    },
  ],
};
