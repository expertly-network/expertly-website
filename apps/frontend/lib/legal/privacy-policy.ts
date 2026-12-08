import type { LegalDoc } from './types';

// Verbatim from "GrowXQ - Privacy_Policy.pdf" (version 1.0), typos included. Amended in place on
// 2026-12-08, still as version 1.0 (pre-launch, so no new consent_policies row): the analytics providers
// (Google Analytics, Microsoft Clarity) named in sections 3.2, 7.2 and 8.
export const PRIVACY_POLICY: LegalDoc = {
  slug: 'privacy',
  label: 'Privacy Policy',
  title: 'GrowXQ Privacy Policy',
  description: 'How GrowXQ collects, uses, discloses and protects personal data.',
  intro: [
    {
      kind: 'p',
      text: 'This Privacy Policy is incorporated by reference into, and should be read together with, the GrowXQ User Agreement and the GrowXQ Cookie & Consent Preferences Policy.',
    },
  ],
  sections: [
    {
      number: '1',
      title: 'Introduction and scope',
      blocks: [
        {
          kind: 'p',
          text: 'This Privacy Policy explains how GrowXQ (“GrowXQ,” “we,” “us,” or “our”) collects, uses, discloses, and protects personal data in connection with GrowXQ (the “Platform”), our curated professional network for verified finance and legal professionals across accounting, tax, corporate advisory, and legal practice, and the clients and organizations who use the Platform to find and engage such professionals.',
        },
        {
          kind: 'p',
          text: 'This Policy applies to all Visitors, Users, and Members and other individuals whose personal data we process in connection with the Platform, regardless of where they are located. It does not apply to information collected outside the Platform, to third-party websites or services linked from the Platform, or to information that has been anonymized or aggregated such that it can no longer be linked to an individual.',
        },
        {
          kind: 'p',
          text: 'GrowXQ is a global platform. This Policy is intended to provide a common global framework for our privacy practices. Where the mandatory law applicable to you provides additional or stronger rights, protections or requirements, those provisions will apply to the extent required. Nothing in this Policy limits any rights or protections that cannot lawfully be excluded or waived.',
        },
        {
          kind: 'p',
          text: 'Capitalized terms used but not defined in this Policy (such as “Platform,” “Visitor,” “User,” “Member,” and “Content”) have the meanings given to them in the User Agreement.',
        },
      ],
    },
    {
      number: '2',
      title: 'Definitions',
      blocks: [
        {
          kind: 'list',
          marker: 'bullet',
          items: [
            '**Personal data:** any information relating to an identified or identifiable natural person, including names, contact details, professional credentials, employment history, IP addresses, device identifiers, and inferences drawn from such data.',
            '**Data subject:** an individual whose personal data we process; in practice, our Visitors, Users, and Members.',
            '**Controller:** the entity that determines the purposes and means of processing personal data. GrowXQ is the controller of the personal data described in this Policy, except where stated otherwise.',
            '**Processor:** a third-party service provider that processes personal data on our instructions.',
            '**Processing:** any operation performed on personal data, including collection, storage, use, disclosure, or deletion.',
            '**Consent:** freely given, specific, informed, and unambiguous agreement, given by a clear affirmative action, rather than by silence, inactivity, or pre-ticked boxes.',
            '**Data breach:** unauthorized access, disclosure, loss, or alteration of personal data.',
            '**De-identification / anonymization:** rendering data unable to be linked back to an individual.',
          ],
        },
      ],
    },
    {
      number: '3',
      title: 'Categories of Personal data we collect',
      subsections: [
        {
          number: '3.1',
          title: 'Information you provide directly',
          blocks: [
            {
              kind: 'list',
              marker: 'bullet',
              items: [
                'Identity and contact information: full name, email address, phone number, country of residence, professional title, and organization.',
                'Professional information: licensing and credentials, areas of specialization, qualifications, certifications, educational background, employment history, and professional affiliations.',
                'Account information: username and password (stored in hashed form), profile photo, biography, and linked professional or social media profiles.',
                'Communications and content: messages exchanged on the Platform, support inquiries, survey responses, and content you post (articles, comments, collaborations).',
                'Payment information: billing address, payment method details, transaction history, and membership-tier information. Card and bank details are collected and stored by our payment processor, not by GrowXQ directly.',
                'Verification information: professional licensing or registration numbers and supporting documents you submit for credential verification.',
              ],
            },
          ],
        },
        {
          number: '3.2',
          title: 'Information collected automatically',
          blocks: [
            {
              kind: 'list',
              marker: 'bullet',
              items: [
                'Device and technical information: IP address, approximate location, browser and device type, and operating system.',
                'Usage information: pages and features accessed, links clicked, search queries, and engagement metrics such as profile views.',
                'Authentication and security data: login timestamps, session identifiers, and (where enabled) multi-factor authentication method.',
                'Session recordings: with your consent, we record anonymised sessions of how pages are used (clicks, scrolling and page navigation) using Microsoft Clarity, with text and form inputs masked.',
              ],
            },
            {
              kind: 'p',
              text: 'Details of the specific cookies and similar technologies we use to collect this information, and how you can control them, are set out in our Cookie & Consent Preferences Policy.',
            },
          ],
        },
        {
          number: '3.3',
          title: 'Information from third parties',
          blocks: [
            {
              kind: 'p',
              text: 'We may receive information from publicly available professional registries, identity-verification providers (with your consent, where required), professional regulatory bodies, and payment processors.',
            },
          ],
        },
        {
          number: '3.4',
          title: 'Sensitive or special-category personal data',
          blocks: [
            {
              kind: 'p',
              text: 'Verification documents you submit, such as professional licensing or registration numbers, or financial details submitted to confirm your professional standing, may incidentally include information treated as sensitive or special category under some data protection laws.',
            },
            {
              kind: 'p',
              text: 'We collect such information only to the extent you choose to submit it for professional verification, use it solely for that purpose, and do not use it for matching, marketing, or any other purpose. Where heightened protections apply under applicable law, we will implement appropriate safeguards.',
            },
          ],
        },
      ],
    },
    {
      number: '4',
      title: 'Purpose and legal grounds for processing',
      blocks: [
        {
          kind: 'p',
          text: 'We process personal data only for specific, lawful and legitimate purposes and only where permitted by applicable law. Depending on the nature of the processing and the law that applies, our legal grounds may include:',
        },
        {
          kind: 'list',
          marker: 'bullet',
          items: [
            'your consent;',
            'performance of a contract or steps taken at your request before entering into a contract;',
            'compliance with a legal, regulatory or professional obligation;',
            'our legitimate business interests, where permitted and where those interests are not overridden by your rights;',
            'protection of vital interests;',
            'performance of a task carried out in the public interest; or',
            'another legal ground recognized by applicable law.',
          ],
        },
        { kind: 'p', text: 'We use personal data for the following purposes:' },
      ],
      subsections: [
        {
          number: '4.1',
          title: 'Service delivery',
          blocks: [
            {
              kind: 'p',
              text: 'To create and maintain your account, verify credentials, operate the directory and matching features, process payments, and provide support.',
            },
          ],
        },
        {
          number: '4.2',
          title: 'Communications',
          blocks: [
            {
              kind: 'p',
              text: 'To send account and transactional messages, respond to inquiries, and, with your opt-in consent, send newsletters or promotional communications.',
            },
          ],
        },
        {
          number: '4.3',
          title: 'Platform improvement',
          blocks: [
            {
              kind: 'p',
              text: 'To analyze usage patterns, develop and test new features, and improve the user experience.',
            },
          ],
        },
        {
          number: '4.4',
          title: 'Personalization and matching',
          blocks: [
            {
              kind: 'p',
              text: 'To personalize content, match professional interests, and surface relevant introductions between Members and Users, including through the automated and AI-assisted features described in Section 12.',
            },
          ],
        },
        {
          number: '4.5',
          title: 'Security and compliance',
          blocks: [
            {
              kind: 'p',
              text: 'To detect and prevent fraud and abuse, protect against unauthorized access, enforce the User Agreement, and comply with legal and regulatory obligations, including anti-money-laundering, tax, and professional-regulatory requirements.',
            },
          ],
        },
        {
          number: '4.6',
          title: 'Professional verification',
          blocks: [
            {
              kind: 'p',
              text: 'To verify professional licenses, qualifications, and employment or educational background, and to maintain the accuracy of the Member directory.',
            },
          ],
        },
      ],
      after: [
        {
          kind: 'p',
          text: 'Where consent is required, we will request it through an appropriate affirmative mechanism. Where consent is not required, we may process personal data on another lawful basis permitted by applicable law.',
        },
      ],
    },
    {
      number: '5',
      title: 'Profiles, matching, analytics and airtificial intelligence',
      blocks: [
        {
          kind: 'p',
          text: 'We use profiling, analytics and automated tools to personalize content, surface relevant professional connections, detect fraud and improve the Platform. Where we use AI or machine learning sytems, including for search, matching or content moderation, the results are provided as a discovery aid and are not recommendation, endorsement or guarantee of any Member’s suitability, as further described in the User Agreement.',
        },
        {
          kind: 'p',
          text: 'We will not rely solely on fully automated decision-making for decisions that have a legal or similarly significant effect on your membership, such as permanent account restriction, without human review.',
        },
      ],
    },
    {
      number: '6',
      title: 'Cookies and similar technologies',
      blocks: [
        {
          kind: 'p',
          text: 'Our use of cookies and similar tracking technologies, including which categories we use, how we obtain your consent, and how you can manage your preferences, is described in full in our Cookie & Consent Preferences Policy, which is incorporated into this Privacy Policy by reference. Where any processing of personal data results from the use of cookies, it is carried out in accordance with this Privacy Policy and applicable law.',
        },
      ],
    },
    {
      number: '7',
      title: 'How we share personal data',
      subsections: [
        {
          number: '7.1',
          title: 'With other Members and Users',
          blocks: [
            {
              kind: 'p',
              text: 'Profile information you choose to make visible, messages you send, and content you post within the Platform are shared with other Members and Users according to your privacy and visibility settings.',
            },
          ],
        },
        {
          number: '7.2',
          title: 'With service providers',
          blocks: [
            {
              kind: 'p',
              text: 'We share personal data with third-party service providers who process it on our behalf and under contract, including cloud hosting, payment processing, email delivery, customer support, analytics, and identity-verification providers. These providers may process data only on our instructions and must maintain appropriate security.',
            },
            {
              kind: 'p',
              text: 'Our analytics providers are Google LLC (Google Analytics and Google Tag Manager) and Microsoft Corporation (Microsoft Clarity).',
            },
          ],
        },
        {
          number: '7.3',
          title: 'With AI and automated processing providers',
          blocks: [
            {
              kind: 'p',
              text: 'Where we use third-party AI or machine-learning providers to support matching, search, or content moderation (Section 13), those providers process the relevant data under contract and in accordance with their own privacy commitments to us. We do not permit such providers to use your data to train their own public models unless we have separately told you and obtained any consent required.',
            },
          ],
        },
        {
          number: '7.4',
          title: 'With professional regulatory bodies',
          blocks: [
            {
              kind: 'p',
              text: 'With your consent, or as required by professional regulation, we may share information with professional regulatory, licensing, or credential-verification bodies relevant to your profession.',
            },
          ],
        },
        {
          number: '7.5',
          title: 'For legal and regulatory reasons',
          blocks: [
            {
              kind: 'p',
              text: 'We may disclose personal data without further notice where required by law, court order, or regulatory request; to protect vital interests; to establish, exercise, or defend legal claims; or for fraud prevention and security purposes.',
            },
          ],
        },
        {
          number: '7.6',
          title: 'In a business transfer',
          blocks: [
            {
              kind: 'p',
              text: 'If GrowXQ is involved in a merger, acquisition, or sale of assets, personal data may be transferred as part of that transaction. We will notify affected Members and, where legally required, provide an opportunity to object.',
            },
          ],
        },
        {
          number: '7.7',
          title: 'Aggregated and de-identified data',
          blocks: [
            {
              kind: 'p',
              text: 'We may share aggregated or de-identified data, from which no individual can be re-identified, for research, industry analysis, or business-intelligence purposes.',
            },
          ],
        },
        {
          number: '7.8',
          title: 'Public and indexable information',
          blocks: [
            {
              kind: 'p',
              text: 'Profile information you choose to make public may be visible to non-Members and indexed by search engines. You can control what is public through your privacy settings.',
            },
          ],
        },
      ],
    },
    {
      number: '8',
      title: 'International data transfers',
      blocks: [
        {
          kind: 'p',
          text: 'GrowXQ is a global platform. Your personal data may be transferred to, stored in or accessed from countries other than the country in which it was collected or where you reside. Those countries may have privacy laws that differ from those of your home jurisdiction.',
        },
        {
          kind: 'p',
          text: 'Where required by applicable law, we will implement an appropriate transfer mechanism or safeguard before transferring personal data internationally. Such safeguards may include contractual protections, adequacy decisions, approved certification mechanisms, consent or another lawful transfer mechanism. We will apply reasonable contractual, technical and organizational measures to protect personal data during international transfers. You may contact us at privacy@growxq.com for further information about safeguards applicable to a particular transfer, subject to confidentiality and security limitations.',
        },
        {
          kind: 'p',
          text: 'This includes analytics data processed by Google LLC and Microsoft Corporation in the United States.',
        },
      ],
    },
    {
      number: '9',
      title: 'Data retention',
      blocks: [
        {
          kind: 'p',
          text: 'We keep personal data only for as long as necessary for the purposes it was collected, or as required by law.',
        },
        {
          kind: 'list',
          marker: 'bullet',
          items: [
            'Account data: for the duration of your membership, and for reasonable period¹ afterward to allow reactivation or resolve outstanding issues, after which it is deleted or de-identified.',
            'Transaction and payment records for the period required to meet tax and financial and professional record-keeping obligations.',
            'Communications and support records: for the reasonable period after account closure, unless a longer period is needed to meet a legal or professional-regulatory obligation',
            'Verification documents: for the duration of your membership and reasonable period afterward, to support re-verification and dispute resolution, then deleted.',
            'Usage and analytics data: retained in aggregated, de-identified form without a fixed end date, since it can no longer be linked to you.',
            'Data subject to a legal or regulatory proceeding: retained until the proceeding (including any applicable limitation period) concludes.',
          ],
        },
        {
          kind: 'p',
          text: 'Where retention is no longer required, we securely delete the data, anonymize it, or render it permanently inaccessible. You may request earlier deletion, subject to the limitations described.',
        },
        {
          kind: 'note',
          text: '¹ determined by reference to applicable limitation periods and tax record-keeping requirements',
        },
      ],
    },
    {
      number: '10',
      title: 'Data security',
      blocks: [
        {
          kind: 'p',
          text: 'We maintain technical and organizational safeguards designed to protect personal data against unauthorized access, disclosure, alteration, and destruction, including encryption of data in transit and at rest, access controls and multi-factor authentication, monitoring and logging, and staff confidentiality obligations and training.',
        },
        {
          kind: 'p',
          text: 'No system is completely secure, and we cannot guarantee protection against every possible threat. You are responsible for keeping your account credentials confidential and for notifying us promptly of any suspected unauthorized access.',
        },
      ],
      subsections: [
        {
          number: '10.1',
          title: 'Data breach notification',
          blocks: [
            {
              kind: 'p',
              text: 'If a personal data breach occurs, we will notify affected individuals and the relevant authority within the timelines that applicable law requires.',
            },
          ],
        },
      ],
    },
    {
      number: '11',
      title: 'Rights and choices',
      blocks: [
        {
          kind: 'p',
          text: 'Subject to applicable law and reasonable identity verification, you may have the right to:',
        },
        {
          kind: 'list',
          marker: 'bullet',
          items: [
            'request access to personal data we hold about you;',
            'request correction, completion or updating of inaccurate or incomplete data;',
            'request deletion or erasure of personal data;',
            'request restriction or limitation of processing;',
            'object to certain processing, including direct marketing;',
            'withdraw consent where processing is based on consent;',
            'request a portable copy of personal data where applicable;',
            'object to or request review of certain solely automated decisions;',
            'opt out of certain marketing, targeted advertising, sale or sharing activities where applicable; and',
            'lodge a complaint with us or with a competent privacy or data-protection authority.',
          ],
        },
        {
          kind: 'p',
          text: 'These rights are not absolute and may be subject to exemptions, limitations, verification requirements, fees or other conditions under applicable law. We will assess and respond to requests in accordance with the law applicable to the request.',
        },
        {
          kind: 'p',
          text: 'To exercise a privacy right, contact us at privacy@growxq.com . We may request information reasonably necessary to verify your identity and protect against unauthorised requests. If we cannot fulfill a request, we will explain the reason unless prohibited by law.',
        },
      ],
      subsections: [
        {
          number: '11.1',
          title: 'Withdrawing consent',
          blocks: [
            {
              kind: 'p',
              text: 'Where we rely on your consent, you may withdraw it at any time, by changing your account settings, using the unsubscribe link in a marketing message, or writing to privacy@growxq.com Withdrawal does not affect the lawfulness of processing carried out before you withdrew.',
            },
          ],
        },
        {
          number: '11.2',
          title: 'Complaints',
          blocks: [
            {
              kind: 'p',
              text: 'You may lodge a complaint with your local data protection authority, particularly if you are unsatisfied with our response to a request or grievance raised with us directly.',
            },
          ],
        },
      ],
    },
    {
      number: '12',
      title: 'Third-party links and services',
      blocks: [
        {
          kind: 'p',
          text: 'The Platform may link to third-party websites or services. We are not responsible for their privacy practices, and we encourage you to review their policies before providing personal data to them. If you link a social media or other third-party account, that provider’s own privacy policy governs the information you authorize us to access, and you can disconnect the linked account at any time in your settings.',
        },
      ],
    },
    {
      number: '13',
      title: 'Member and User responsibility for shared information',
      blocks: [
        {
          kind: 'p',
          text: 'Members and Users are responsible for the accuracy of information they submit and for content they post, and must obtain any necessary consent before sharing another person’s information through the Platform. If another Member or User misuses or improperly discloses your personal data through the Platform, you can report it to us at privacy@growxq.com; we will investigate and take appropriate action, consistent with the User Agreement. Liability for misuse of the Platform, and the limitations that apply to GrowXQ’s own liability, are addressed in the User Agreement rather than in this Policy.',
        },
      ],
    },
    {
      number: '14',
      title: 'Children and age restrictions',
      blocks: [
        {
          kind: 'p',
          text: 'The Platform is intended for individuals who meet the minimum age or eligibility requirements set out in the User Agreement. We do not knowingly process personal data of individuals who do not meet those requirements. If we become aware that we have collected personal data from an individual who does not meet the eligibility requirements, we will take steps to delete or restrict that data in accordance with applicable law.',
        },
      ],
    },
    {
      number: '15',
      title: 'Updates to this Privacy Policy',
      blocks: [
        {
          kind: 'p',
          text: 'We may update this Policy to reflect changes in our practices, to comply with new laws, or to improve clarity. We will post the updated Policy on the Platform and revise the “Last updated” date; where a change is material, we will also notify Members by email and, where required by law, seek fresh consent before the change takes effect. Continuing to use the Platform after an update takes effect constitutes acceptance of the revised Policy; if you do not agree, you may terminate your membership as described in the User Agreement.',
        },
      ],
    },
    {
      number: '16',
      title: 'How to contact us',
      blocks: [
        {
          kind: 'p',
          text: 'For questions, requests or complaints about this Privacy Policy or our privacy practices, you may contact us at:',
        },
        {
          kind: 'list',
          marker: 'bullet',
          items: ['Name: Mukesh Kumar, Grievance Officer', 'Email: privacy@growxq.com'],
        },
        {
          kind: 'p',
          text: 'Where applicable law requires us to appoint a data protection officer, grievance officer, local representative or other contact, we will publish their details here or in a separate notice.',
        },
      ],
    },
    {
      number: '17',
      title: 'Applicable-law savings clause',
      blocks: [
        {
          kind: 'p',
          text: 'This Policy is intended to operate globally. Where the mandatory law applicable to you provides additional or stronger rights, protections or requirements, those provisions will apply to the extent required. Nothing in this Policy limits any rights or protections that cannot lawfully be excluded or waived.',
        },
      ],
    },
  ],
};
