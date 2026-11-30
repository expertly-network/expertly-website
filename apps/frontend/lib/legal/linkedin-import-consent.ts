import type { LegalDoc } from './types';

// Verbatim from "GrowXQ - LinkedIn Profile Import Consent Policy.pdf" (version 1.0).
export const LINKEDIN_IMPORT_CONSENT: LegalDoc = {
  slug: 'linkedin-import',
  label: 'LinkedIn Import Consent',
  title: 'LinkedIn Profile Import Consent Policy',
  issuer: 'GrowXQ Inc',
  description: 'How GrowXQ collects and uses information from your LinkedIn account to pre-fill your member profile.',
  sections: [
    {
      number: '1',
      title: 'Purpose',
      blocks: [
        {
          kind: 'p',
          text: 'This policy explains how GrowXQ Inc ("we", "us") collects and uses information from your LinkedIn account to create and pre-fill your member profile on GrowXQ. Importing from LinkedIn is optional. You can always build your profile manually.',
        },
      ],
    },
    {
      number: '2',
      title: 'How the import works',
      blocks: [
        {
          kind: 'p',
          text: 'We only import data through LinkedIn\'s official sign-in and authorisation flow ("Sign In with LinkedIn using OpenID Connect"), or from a file that you yourself upload (for example, your LinkedIn data export or CV). When you choose to connect, LinkedIn shows you a permission screen, and you decide whether to approve it.',
        },
        {
          kind: 'p',
          text: "We do not scrape LinkedIn, use automated tools to collect your profile or anyone else's, or access your account using your password.",
        },
      ],
    },
    {
      number: '3',
      title: 'What we collect',
      blocks: [
        { kind: 'p', text: 'With your consent, we may receive the following from LinkedIn:' },
        {
          kind: 'list',
          marker: 'bullet',
          items: [
            'Your name',
            'Your profile picture',
            'Your email address (and whether LinkedIn has verified it)',
            'Your language/local',
            'Any additional fields you choose to upload from your LinkedIn data export, such as headline, current role, employer, education, skills',
          ],
        },
        {
          kind: 'p',
          text: 'We do not receive your LinkedIn password, your connections, your messages, or your activity on LinkedIn.',
        },
      ],
    },
    {
      number: '4',
      title: 'Why we collect it',
      blocks: [
        { kind: 'p', text: 'We use the imported information only to:' },
        {
          kind: 'list',
          marker: 'bullet',
          items: [
            'Create and pre-fill your member profile;',
            'Verify and secure your account (for example, email confirmation);',
            'Show your profile to other members and to users according to your visibility settings;',
          ],
        },
        {
          kind: 'p',
          text: 'We will not use your imported data for purposes not listed here, including advertising, sale to third parties, or training of AI models, unless you separately agree.',
        },
      ],
    },
    {
      number: '5',
      title: 'Your consent',
      blocks: [
        {
          kind: 'list',
          marker: 'alpha-paren',
          items: [
            'Consent is voluntary, specific and informed. Connecting LinkedIn is never a condition of joining the platform.',
            'We rely on an unticked, affirmative action (clicking "Import from LinkedIn" and approving on LinkedIn\'s screen). Silence or pre-ticked boxes are not consent.',
            'Before you connect, you will see a summary of the fields we will import and why.',
            'You can review and edit every imported field before your profile goes live. Nothing is published until you confirm.',
            'If we later want to use your data for a new purpose, we will ask for fresh consent.',
          ],
        },
      ],
    },
    {
      number: '6',
      title: 'Who sees your information',
      blocks: [
        {
          kind: 'list',
          marker: 'bullet',
          items: [
            'Other members and visitors see only what your profile visibility settings allow.',
            'Service providers who host or support our platform process data on our behalf under written confidentiality and data protection terms.',
            'We do not sell your personal data.',
            'We disclose data where required by law or a competent authority.',
          ],
        },
      ],
    },
    {
      number: '7',
      title: 'Retention',
      blocks: [
        {
          kind: 'p',
          text: 'We keep imported data for as long as your account is active. If you delete your account or withdraw consent, we delete or anonymise the imported data within 30 days, except where the law requires us to retain it. LinkedIn access tokens are stored securely and are deleted when you disconnect.',
        },
      ],
    },
    {
      number: '8',
      title: 'Rights & Choices',
      blocks: [
        {
          kind: 'list',
          marker: 'alpha-paren',
          items: [
            "Withdraw consent and disconnect LinkedIn from [Settings > Connected Accounts]. You can also revoke our access from your LinkedIn account's permissions settings;",
            'Access and correct the information we hold about you;',
            'Delete imported data or your whole account;',
            'Request a copy of your data [in a portable format];',
            'Complain to us or to the data protection authority in your country.',
          ],
        },
        {
          kind: 'p',
          text: 'Withdrawing consent does not affect processing done before withdrawal. It may mean we can no longer pre-fill or refresh your profile from LinkedIn.',
        },
      ],
    },
    {
      number: '9',
      title: 'Accuracy and third-party information',
      blocks: [
        {
          kind: 'p',
          text: 'You confirm that the information you import and publish is your own and accurate. Do not import or upload information about another person.',
        },
      ],
    },
    {
      number: '10',
      title: 'Security',
      blocks: [
        {
          kind: 'p',
          text: 'We protect imported data with encryption in transit and at rest, access controls limited to staff who need it, and regular security reviews. We will notify you and the relevant authority of a data breach as required by law.',
        },
      ],
    },
    {
      number: '11',
      title: 'Independence from LinkedIn',
      blocks: [
        {
          kind: 'p',
          text: "GrowXQ Inc is not affiliated with or endorsed by LinkedIn. Your use of LinkedIn remains subject to LinkedIn's own terms and privacy policy.",
        },
      ],
    },
  ],
};
