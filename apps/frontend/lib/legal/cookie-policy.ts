import type { LegalDoc } from './types';

// Verbatim from "GrowXQ - Cookie_Policy.pdf" (version 1.0).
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
          text: 'We categorize Cookies as follows. The specific third-party tools and vendors used within each category will be identified in the table below once selected; this Policy will be updated accordingly before any such tool is deployed.',
        },
        {
          kind: 'table',
          head: ['Category', 'Purpose', 'Examples', 'Typical duration', 'Consent required?'],
          rows: [
            [
              'Strictly necessary',
              'Enable core functionality such as logging in, maintaining a session, remembering security settings, and preventing fraud',
              'Session/authentication tokens, load-balancing cookies, CSRF-protection tokens',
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
              '[to be finalized once analytics tooling is selected]',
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
          text: "The specific cookies in use, along with their names, providers, and expiry periods, are maintained on a live, itemized basis in the Platform's cookie preference center, which is kept current on an ongoing basis as tools change. This table reflects the categories of cookies used and the general purposes they serve; it is not intended to be re-typed each time a specific cookie or vendor changes.",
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
          items: [
            '**Accept all** – consent to all categories of Cookies',
            '**Reject non-essential** – decline all categories except Strictly necessary Cookies',
            '**Customize** – choose which categories to allow, individually',
          ],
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
