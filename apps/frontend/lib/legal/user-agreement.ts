import type { LegalBlock, LegalDoc } from './types';

// Verbatim from "GrowXQ - User & Member Agreement.pdf" (version 1.0), typos and bracketed
// placeholders included.

const p = (text: string): LegalBlock => ({ kind: 'p', text });
const paren = (...items: string[]): LegalBlock => ({ kind: 'list', marker: 'alpha-paren', items });
const bullets = (...items: string[]): LegalBlock => ({ kind: 'list', marker: 'bullet', items });

export const USER_AGREEMENT: LegalDoc = {
  slug: 'terms',
  label: 'User & Member Agreement',
  title: 'User & Member Agreement',
  issuer: 'GrowXQ',
  description: 'The terms that govern access to and use of GrowXQ by Visitors, Users and Members.',
  sections: [
    {
      number: '1',
      title: 'Acceptance of terms',
      blocks: [
        p(
          'By accessing, browsing, creating an account or using our professional services network (the “Platform”), including its content, services and features, you agree to be legally bound by this User & Member Agreement (the “Agreement”). In this Agreement, “we,” “us” and “our” refer to GrowXQ, the operator of the Platform, and “you” or “your” refers to the person accessing or using the Platform. If you do not agree to this Agreement, do not use the Platform.'
        ),
        p(
          'This Agreement applies to all users, including registered Members, non-members accessing public content, and service providers. Your continued use of the Platform after any changes to this Agreement become effective constitutes acceptance of the revised Agreement.'
        ),
      ],
    },
    {
      number: '2',
      title: 'Definitions and interpretation',
      subsections: [
        {
          number: '2.1',
          title: 'Key terms',
          blocks: [
            bullets(
              '**"Platform"** – the professional networking service, including website, mobile applications, APIs, databases, technology, content, features and all related services',
              '**“Visitor”** means any person who accesses or browses publicly available portions of the Platform without creating an account.',
              '**"User"** – any person who creates an account on, accesses, or uses the Platform for the purpose of accessing information, discovering Members, communicating with Members, submitting enquiries or requests, or using other features made available to Users',
              '**"Member"** – a registered user who has completed the Platform’s applicable identity and professional credential verification and membership requirements, has been approved as a member by the Platform, has paid all applicable membership fees, and has accepted the applicable membership terms and conditions.',
              '**"Content"** – any text, images, documents, videos, profiles, reviews, posts, recommendations, messages, feedback and other information/data uploaded, submitted, transmitted or otherwise made available through the Platform',
              '**"Services"** – all features, functions, and capabilities offered, including networking, profile hosting, messaging, and professional tools',
              '**“Professional Services”** - means the professional, advisory, legal, accounting, tax, financial, company secretarial or other services independently offered by a Member to a User.',
              '**"Eligible professionals"** – qualified accounting professionals, company secretaries, legal professionals, and other similar specialists meeting the Platform criteria',
              '**"Network"** – the collective community of verified professionals using the Platform who provide services in a defined area of specialization and whose identity and qualification have been verified by the Platform.',
              '**“Verification”** means the process by which the Platform verifies information relating to a member’s identity, qualification, license, registration or professional status based on information and sources reasonably available to the Platform.'
            ),
          ],
        },
        {
          number: '2.2',
          title: 'Governing law',
          blocks: [
            p(
              'This Agreement shall be governed by and construed in accordance with the laws of home state of operations, without regard to conflict of law principles.'
            ),
            p(
              'Subject to Section 12 (Dispute Resolution), the courts of **[City, Jurisdiction]** shall have exclusive jurisdiction over matters arising out of or relating to this Agreement or your use of the Platform.'
            ),
          ],
        },
      ],
    },
    {
      number: '3',
      title: 'Membership structure and fees',
      subsections: [
        {
          number: '3.1',
          title: 'Eligibility requirements',
          blocks: [
            p('To register as a premium member, you must:'),
            {
              kind: 'list',
              marker: 'alpha',
              items: [
                {
                  text: 'Be a qualified or licensed professional currently practicing in one of the following categories:',
                  blocks: [
                    bullets(
                      'Chartered Accountant (CA)',
                      'Company Secretary (CS)',
                      'Certified Public Accountant (CPA USA)',
                      'Chartered Certified Accountant (ACCA)',
                      'Chartered Management Accountant (CMA)',
                      'Chartered Financial Analyst (CFA)',
                      'Certified Internal Auditor (CIA)',
                      'Chartered Institute of Management Accountants (CIMA)',
                      'Chartered Global Management Accountant (CGMA)',
                      'Certified General Accountant (CGA)',
                      'Association of Accounting Technicians (AAT)',
                      'Association of Chartered Accountants (ACA)',
                      'Chartered Professional Accountant (CPA Canada)',
                      'Public Accountant (PA)',
                      'Cost and Management Accountant',
                      'Certified Practicing Accountant (CPA Australia)',
                      'Enrolled Agents',
                      'Barrister',
                      'Advocate/ Senior Advocate / Counsel',
                      'Notary',
                      'Solicitor',
                      'Any other equivalent qualifications from a recognized institution'
                    ),
                  ],
                },
                'Provide genuine identity and professional credentials for verification',
                'Have the legal capacity to enter into contracts',
                'Not be subject to sanctions, restrictions, or prohibitions in your jurisdiction',
                'Agree to comply with all applicable professional and regulatory standards',
              ],
            },
          ],
        },
        {
          number: '3.2',
          title: 'Membership categories',
          blocks: [
            p('The Platform offers the following account tiers:'),
            {
              kind: 'table',
              head: ['Account tiers', 'Fee', 'Key benefits'],
              rows: [
                [
                  'Users',
                  'Currently Free',
                  'Limited access to knowledge databases, member profiles and contact access.',
                ],
                [
                  'Members',
                  'Prices and payment terms are presented when you sign up or renew',
                  'Verified badge, networking privileges, premium search filters, direct messaging, content analytics, profile priority.',
                ],
              ],
            },
          ],
        },
        {
          number: '3.3',
          title: 'Membership renewal and cancellation',
          blocks: [
            paren(
              'Memberships will automatically renew for successive periods of the same duration at the applicable membership fee unless the Member disables automatic renewal before the applicable renewal date.',
              'Members may disable automatic renewal through the account settings or by contacting the Platform in writing at least 15 days before expiry/renewal date.',
              'Cancellation of automatic renewal does not terminate the then-current membership period. Unless otherwise required by applicable law, the Member will continue to have access to paid membership benefits until the end of the current paid period.',
              'Unless expressly stated otherwise or required by applicable law, membership fees are non-refundable and no pro-rata refund will be provided for unused portions of a membership period.',
              'Upon cancellation, all premium benefits shall cease immediately after the expiry of the current paid membership term; no pro-rata refunds apply',
              "Archived content remains the member's property but may not be accessed through the Platform after cancellation",
              'The Platform may suspend or terminate membership for non-payment in accordance with Section 11.'
            ),
          ],
        },
        {
          number: '3.4',
          title: 'Payments and Taxes',
          blocks: [
            paren(
              'Membership fees must be paid using the payment methods made available by the Platform.',
              'You authorise the Platform or its designated payment service provider to charge the applicable membership fees and taxes to your selected payment method which shall be due before activation of membership.',
              'All fees are exclusive of applicable GST, VAT, sales tax, withholding tax or other applicable taxes unless expressly stated otherwise.',
              "You are responsible for any taxes applicable to your purchase or use of the membership, except taxes imposed on the Platform's income.",
              'Where required by law, the Platform may issue invoices or other tax documentation in accordance with applicable requirements.'
            ),
          ],
        },
        {
          number: '3.5',
          title: 'Membership Nature and Limitations',
          blocks: [
            p(
              'Membership provides access to certain networking, discovery, visibility and professional-development features of the Platform. Membership does not constitute employment, partnership, agency, franchise, accreditation or endorsement by the Platform.'
            ),
            p(
              'Membership does not guarantee that a Member will receive any particular number of enquiries, introductions, referrals, engagements, clients, mandates, revenue or business opportunities.'
            ),
            p(
              'The Platform may determine the availability, scope and eligibility of particular membership benefits and features and may modify, suspend or discontinue individual features in accordance with this Agreement.'
            ),
            p(
              'Membership is non-exclusive, and the Network may admit other members, including those operating in the same geography, sector, or practice area.'
            ),
            p(
              'Admission to, renewal of, and continued participation in the Network are subject to the Network’s sole discretion, including qualitative assessments and capacity-related considerations.'
            ),
          ],
        },
      ],
    },
    {
      number: '4',
      title: 'Member rights and responsibilities',
      subsections: [
        {
          number: '4.1',
          title: 'Grant of license',
          blocks: [
            p('The Platform grants you a limited, non-exclusive, revocable license to:'),
            paren(
              'Access and use the Platform for professional networking purposes',
              'Create a user profile and upload content you own or have rights to',
              'Connect with other qualified professionals within the network',
              'Download or export your own data as permitted'
            ),
            p('This license is personal and non-transferable. You may not sublicense, sell, or share your account.'),
          ],
        },
        {
          number: '4.2',
          title: 'Account security',
          blocks: [
            paren(
              'You are responsible for maintaining confidentiality and security of your account credentials and for all activity conducted through your account, except to the extent caused by the Platform’s failure to implement reasonable security measures required under applicable law',
              'You must not share your account credentials with any other person or permit any unauthorized person to access your account.',
              'You must promptly notify the Platform if you become aware of any or suspect unauthorized access, loss of credentials, security incident or suspected compromise of your account.',
              'The Platform may temporarily suspend access to an account where it reasonably believes that the account has been compromised or is being used in violation of this Agreement or applicable law.'
            ),
          ],
        },
        {
          number: '4.3',
          title: 'Member conduct standards',
          blocks: [
            p('As a member of a professional network, you agree to:'),
            paren(
              'Act with professional integrity and treat other members professionally and respectfully.',
              'Comply with all applicable laws, regulations, and professional standards',
              'Provide accurate, truthful information in your profile and all communications',
              'Maintain professional confidentiality standards consistent with your profession',
              'Use the Platform for legitimate professional networking and business development',
              'Respect intellectual property rights of all members and third parties',
              'Not represent or imply to any User or third party that the Platform has vetted, endorsed, recommended, or guaranteed the quality of the Member’s professional services beyond the scope of verification described in Section 8.4'
            ),
          ],
        },
        {
          number: '4.4',
          title: 'User obligations',
          blocks: [
            p('Non-Member Users agree to:'),
            paren(
              'Provide accurate information when creating an account or submitting a consultation or contact request',
              'Use consultation or contact requests only for genuine professional inquiries, and not to solicit unpaid work, extract Member contact details for unrelated commercial purposes, or circumvent this Agreement',
              'Engage directly and independently with any Member they contact; the Platform is not a party to, and assumes no responsibility for, the terms, performance, fees, or outcome of any resulting engagement',
              'Comply with Sections 5 (Prohibited conduct), 7 (Data protection and privacy), and 14 (Restrictions and compliance) of this Agreement, which apply equally to Users and Members'
            ),
          ],
        },
        {
          number: '4.5',
          title: 'Nature of the Platform and Professional Engagements',
          blocks: [
            paren(
              'The Platform is a technology and professional networking Platform that enables Users to discover, communicate with and independently evaluate Members.',
              'The Platform itself does not provide legal, accounting, tax, audit, financial, company secretarial, consulting or other professional services.',
              'Any professional Services provided by a Member to a User are provided independently by that Member. The Platform is not a party to, and does not control or supervise, any engagement between a User and a Member.',
              'Any Agreement relating to the scope of Professional Services, fees, deliverables, timelines, confidentiality, professional obligations and other engagement terms shall be agreed directly between the relevant User and Member, unless expressly stated otherwise by the Platform.',
              'Members are solely responsible for determining whether they are qualified and authorised to provide the relevant Professional Services and whether accepting an engagement is consistent with their professional, regulatory and ethical obligations.',
              'Users are responsible for conducting their own due diligence before engaging a Member and for independently evaluating the suitability of any Member for their particular requirements.'
            ),
            p(
              'The Platform does not guarantee the quality, outcome, accuracy, timeliness or suitability of any Professional Services provided by a Member.'
            ),
          ],
        },
        {
          number: '4.6',
          title: 'Professional and Regulatory Compliance',
          blocks: [
            paren(
              'Members acknowledge that they may be subject to professional, ethical, licensing, advertising, solicitation, independence, confidentiality and other regulatory requirements applicable to their profession and jurisdiction.',
              'Each Member is solely responsible for ensuring that their use of the Platform, profile, Content, communications, endorsements, testimonials, service descriptions and interactions with Users comply with all applicable professional and regulatory requirements.',
              'Members shall not use the Platform in any manner that would cause them to breach applicable professional standards or regulatory requirements.',
              'Where the Platform becomes aware of conduct or Content that may violate applicable law or professional requirements, it may remove or restrict such Content, suspend relevant features, suspend verification or take other appropriate action in accordance with this Agreement.',
              "The Platform does not provide regulatory or professional compliance advice to Members and does not warrant that any particular use of the Platform is permissible under the rules applicable to a Member's profession."
            ),
          ],
        },
        {
          number: '4.7',
          title: 'Confidential and Sensitive Information',
          blocks: [
            paren(
              'Users and Members must exercise appropriate care when transmitting information through the Platform.',
              'You must not upload, disclose or transmit through the Platform any confidential information, privileged communications, trade secrets, personal data, client information or other sensitive information unless you are legally entitled to do so and have taken all measures required by applicable law, professional standards and your contractual obligations.',
              'Members remain solely responsible for complying with their professional duties relating to client confidentiality, legal privilege, professional secrecy and protection of client information.',
              'The Platform does not guarantee that communications transmitted through the Platform will constitute privileged or confidential communications between a Member and a User.'
            ),
          ],
        },
        {
          number: '4.8',
          title: 'Messaging and Communications',
          blocks: [
            paren(
              'The Platform may provide messaging, enquiry, consultation-request or other communication functionality between Users and Members.',
              'Users and Members must use such functionality only for legitimate professional purposes and must not use it for spam, harassment, unlawful solicitation, misleading representations, mass marketing or other prohibited activities.',
              'Users and Members remain responsible for the content of their communications and for complying with applicable confidentiality, privacy and professional obligations.',
              'The Platform may use automated tools and, where permitted by applicable law, review communications for purposes including security, fraud prevention, abuse detection, enforcement of this Agreement and compliance with law.',
              'The Platform does not guarantee that communications will be delivered, retained or available indefinitely.',
              'Communications may be scanned/processed by automated systems for spam, malware, fraud, abuse, prohibited content, security and compliance purposes.',
              'Authorised personnel or service providers may access/review communications where reasonably necessary, for example, in response to complaints/reports, suspected violations, security incidents, technical support, legal obligations, or investigations.',
              'Communications should **not be assumed to be completely private or confidential**, and users should not share information through the Platform where doing so would breach their professional/confidentiality obligations.'
            ),
          ],
        },
      ],
    },
    {
      number: '5',
      title: 'Prohibited conduct',
      blocks: [
        p('You must not:'),
        paren(
          '**Harassment or discrimination** – engage in bullying, harassment, stalking, threats, or discrimination based on protected characteristics (race, sex, gender, religion, caste, disability, sexual orientation, or any other characteristic protected by applicable law.)',
          '**Fraudulent activity** – misrepresent credentials, qualifications, professional status, or identity; use fake profiles or credentials',
          '**Unauthorized data access** – attempt to access, scrape, extract, or mine user data; reverse engineer the Platform; attempt to access, scrape, extract, or mine User data, reverse engineer the Platform, or use unauthorized automated tools, bots, scripts or other automated means to access, collect or extract data from the Platform',
          "**AI training and data mining** – use any Content, profile information, or data obtained from the Platform to train, test, fine-tune, or validate any artificial-intelligence or machine-learning model or system, or to build a competing directory or dataset, without the Platform's prior written consent",
          '**Intellectual property infringement** – upload content that violates copyrights, trademarks, patents, or trade secrets; plagiarize materials',
          '**Illegal content** – share content that is illegal, promotes violence, terrorism, child exploitation, or violates applicable laws',
          '**Solicitation and spam** – mass messaging, unsolicited commercial promotions, pyramid schemes, or multi-level marketing (mlm)',
          '**Malicious activity** – distribute malware, viruses, or malicious code; attempt phishing or social engineering; disrupt Platform functionality',
          '**Conflicts of interest** – engage in undisclosed conflicts of interest; use the Platform to unfairly compete with the network operator',
          "**Confidentiality breach** – disclose other members' confidential information or violate professional-client privilege",
          "**Unauthorized competitions** – create competing professional networks or duplicate the Platform's services without authorization"
        ),
      ],
    },
    {
      number: '6',
      title: 'Intellectual property rights',
      subsections: [
        {
          number: '6.1',
          title: 'Platform ownership',
          blocks: [
            p(
              'All intellectual property rights in the Platform, including design, code, features, documentation, and trademarks, are owned exclusively by the Platform operator ("IP owner"). Your use does not grant you ownership rights.'
            ),
          ],
        },
        {
          number: '6.2',
          title: 'Member-generated content',
          blocks: [
            {
              kind: 'list',
              marker: 'alpha-paren',
              items: [
                {
                  text: 'You retain ownership of content you create and submit to the Platform, subject to the rights granted to the Platform under this Agreement.',
                  blocks: [
                    p(
                      'By submitting Content to the Platform, you grant the Platform a non-exclusive, perpetual, worldwide, royalty-free license to:'
                    ),
                    bullets(
                      'host, store, reproduce display, and distribute your content for Platform operations',
                      'Otherwise use such Content solely to the extent reasonably necessary to operate, maintain, secure, improve and provide the Platform and its features.'
                    ),
                  ],
                },
                "This license includes the right to create technical copies, backups and archives and to display information contained in your profile in connection with the Platform's directory, search, matching and networking features.",
                'Where Content has been incorporated into aggregated or anonymized datasets, the Platform may continue to use such aggregated or anonymized information after termination of your account.',
                'Content remains publicly visible unless you delete it',
                'Deletion does not remove copies distributed by the Platform',
                'You represent and warrant that you own or otherwise have all rights necessary to submit the Content and grant the rights described in this Section.',
              ],
            },
          ],
        },
        {
          number: '6.3',
          title: 'Content attribution and citations',
          blocks: [
            p("When referencing or sharing other members' content, you must:"),
            paren(
              'Provide clear attribution and credit to the original author',
              'Include a link to the original content',
              "Not present others' work as your own",
              'Comply with citation norms of your profession'
            ),
          ],
        },
        {
          number: '6.4',
          title: 'Infringement notices',
          blocks: [
            p(
              'The Platform respects intellectual property rights and will respond to notices of alleged infringement in accordance with applicable law. If you believe content on the Platform infringes your intellectual property rights, submit a written notice to privacy@growxq.com identifying the material, your rights in it, and your contact details. The Platform may remove or disable access to allegedly infringing material and may suspend or terminate the accounts of repeat infringers. This Section does not itself confer any statutory safe-harbor protection; where such protection is sought under a specific law, the Platform must separately comply with that law’s designation and notice requirements.'
            ),
          ],
        },
        {
          number: '6.5',
          title: 'Reviews and testimonials',
          blocks: [
            p(
              "Where the Platform permits Users to submit reviews, ratings, or testimonials about a Member, such content must reflect the User's own genuine experience and must not be fabricated, incentivized in exchange for a positive rating, or submitted by the Member about themselves or a competitor. The Platform may, but is not obligated to, moderate, verify, edit, or remove any review. Reviews reflect the opinions of the individuals who submit them and are not verified, endorsed, or adopted by the Platform as fact."
            ),
          ],
        },
        {
          number: '6.6',
          title: 'Feedback',
          blocks: [
            p(
              'If you choose to send the Platform any suggestions, ideas, or other feedback about the Services, the Platform may use that feedback for any purpose without any obligation, attribution, or compensation to you.'
            ),
          ],
        },
        {
          number: '6.7',
          title: 'Artificial Intelligence and Automated Processing',
          blocks: [
            paren(
              'The Platform may use automated systems, algorithms and artificial intelligence technologies to support search, discovery, matching, ranking, content organization, moderation, analytics, recommendations and other Platform functionality.',
              'Information provided by Users and Members may be processed by such systems for the purposes described in this Agreement and the Privacy Policy.',
              'Unless expressly stated otherwise in the Privacy Policy or otherwise agreed with you, the Platform will not use private communications or other confidential Content for the purpose of training a publicly available generative artificial intelligence model.',
              'AI-generated or algorithmically generated results may be incomplete, inaccurate or unsuitable for a particular purpose. Such results are provided as a tool for discovery and do not constitute professional advice, endorsement, referral or recommendation.',
              'Users and Members remain responsible for independently evaluating information, profiles and recommendations generated or surfaced by the Platform.'
            ),
          ],
        },
      ],
    },
    {
      number: '7',
      title: 'Data protection and privacy',
      subsections: [
        {
          number: '7.1',
          title: 'Data handling',
          blocks: [
            paren(
              "The Platform collects, uses, stores and otherwise processes personal data in accordance with the Platform's Privacy Policy and applicable data protection and privacy laws.",
              'The Privacy Policy forms part of this Agreement and describes the categories of personal data collected, purposes of processing, data retention, sharing with service providers, international transfers, data subject rights and other applicable privacy practices.',
              'By using the Platform, you acknowledge that your personal data may be processed for purposes including account creation and administration, identity and credential verification, Platform security, communication, search and matching, analytics, service improvement, legal compliance and other purposes described in the Privacy Policy.',
              'Where consent is required by applicable law, the Platform will obtain such consent through an appropriate mechanism.'
            ),
          ],
        },
        {
          number: '7.2',
          title: 'GDPR and data protection laws',
          blocks: [
            p(
              'For members in GDPR jurisdictions or jurisdictions with equivalent data protection laws, including India’s Digital Personal Data Protection Act, 2023 (“DPDP Act”) where applicable:'
            ),
            paren(
              'The Platform will provide Users and Members with the rights available to them under applicable data protection law, subject to applicable legal limitations and exemptions.',
              'Requests relating to access, correction, deletion, withdrawal of consent, restriction of processing or other applicable data rights may be submitted through the contact details specified in the Privacy Policy.',
              'The Platform may retain personal data for as long as reasonably necessary to provide the Services, comply with legal and regulatory obligations, resolve disputes, prevent fraud and abuse, enforce this Agreement and protect its legitimate business interests, subject to applicable law.',
              'The Platform shall not transfer data to non-compliant jurisdictions.',
              'Data breach notifications shall be provided as required by law.'
            ),
          ],
        },
        {
          number: '7.3',
          title: 'Security measures',
          blocks: [
            p(
              'The Platform implements reasonable technical and organizational measures designed to protect personal data and Platform systems against unauthorized access, loss, misuse, alteration and disclosure.'
            ),
            p(
              'Such measures may include, as appropriate to the nature and risks of the processing, encryption, access controls, authentication, monitoring, backup procedures, incident response processes and appropriate vendor and personnel safeguards.'
            ),
            p(
              'No electronic system or transmission of information can be guaranteed to be completely secure. Accordingly, the Platform does not warrant that the Platform or information transmitted through it will be free from every possible security vulnerability or unauthorized access.'
            ),
          ],
        },
      ],
    },
    {
      number: '8',
      title: 'Member verification and professional standards',
      subsections: [
        {
          number: '8.1',
          title: 'Credential verification',
          blocks: [
            paren(
              'All members must undergo identity and credential verification before membership status is granted',
              'Verification may include documentary proof (licenses, certificates, professional registration)',
              'False credentials result in immediate membership termination and potential legal action',
              'The Platform may reverify credentials periodically',
              'Where false or materially inaccurate credentials are discovered after a Member has engaged with one or more Users through the Platform, the Platform may notify affected Users that the Member’s verified status has been revoked'
            ),
          ],
        },
        {
          number: '8.2',
          title: 'Professional code of conduct',
          blocks: [
            paren(
              'Members must comply with ethical standards of their respective professions',
              'Members must maintain professional liability insurance as required by law',
              'Members must report and cooperate with investigations of misconduct',
              'Violations of professional ethics may result in suspension or termination'
            ),
          ],
        },
        {
          number: '8.3',
          title: 'Regulatory compliance',
          blocks: [
            paren(
              'Members acknowledge responsibility for compliance with professional regulations (bar councils, chartered accountant bodies, tax authority requirements, etc.)',
              'The Platform does not replace regulatory compliance obligations',
              'Members shall not use the Platform to evade regulatory oversight'
            ),
          ],
        },
        {
          number: '8.4',
          title: 'Scope and limits of verification',
          blocks: [
            p(
              'Credential verification under this Section 8 confirms only that, as of the date of verification or most recent re-verification, the information or professional credential submitted by the Member was reasonably verified against documentation or sources available to the Platform at that time.'
            ),
            p('Verification does not confirm or constitute an endorsement, guarantee, or warranty by the Platform of:'),
            paren(
              "the Member's competence, experience or quality of work;",
              "the Member's financial standing;",
              "the Member's professional liability history;",
              "the Member's absence of disciplinary proceedings, except to the extent expressly verified by the Platform; or",
              'the suitability of the Member for any particular engagement.'
            ),
            p('Verification does not replace a User’s own diligence before engaging a member.'),
            p(
              'Members must promptly notify the Platform of any suspension, cancellation, expiry, restriction or material change affecting their professional qualification or license.'
            ),
            p(
              'The Platform may suspend or remove a Verified status where verification information is outdated, incomplete, inaccurate or reasonably believed to be unreliable.'
            ),
            p(
              'The “Verified” badge and related representations on the Platform shall be interpreted consistently with this Section.'
            ),
          ],
        },
        {
          number: '8.5',
          title: 'Directory listing and visibility',
          blocks: [
            p(
              'Members are, by default, listed and searchable in the Platform’s directory and search results as part of an active membership. Members may adjust their visibility settings through account controls made available by the Platform, where such controls are offered.'
            ),
          ],
        },
        {
          number: '8.6',
          title: 'AI-based search and matching',
          blocks: [
            p(
              'The Platform’s search and matching features, including any natural-language or AI-based search, use automated and artificial-intelligence-based systems to surface Members based on information provided by Members and search criteria provided by Users. Such search results and suggestions do not constitute a recommendation, endorsement, or referral by the Platform, may contain errors or inaccuracies, and any reliance on them is at the User’s own risk. AI-based suggestions are not a substitute for a User’s own independent evaluation of a member’s qualifications and suitability for a specific matter.'
            ),
          ],
        },
        {
          number: '8.7',
          title: 'Conflicts of Interest',
          blocks: [
            p(
              'Members are solely responsible for conducting all conflict-of-interest, independence and client-acceptance checks required by applicable law, professional standards or their internal policies before accepting any engagement through or arising from the Platform.'
            ),
            p(
              "The Platform's search, matching, introduction or recommendation features do not constitute a conflict-of-interest check and must not be relied upon for that purpose."
            ),
            p(
              'A Member must decline, withdraw from or appropriately manage any engagement where required by applicable professional or legal requirements.'
            ),
          ],
        },
      ],
    },
    {
      number: '9',
      title: 'Limitation of liability',
      subsections: [
        {
          number: '9.1',
          title: 'Platform "as-is" provision',
          blocks: [
            p(
              'The Platform is provided "as-is" and "as-available" without warranties. The Platform operator disclaims all express and implied warranties, including:'
            ),
            paren(
              'Merchantability, fitness for a particular purpose, and non-infringement',
              'Uninterrupted, error-free, or secure access',
              'Accuracy, completeness, or reliability of content or member profiles',
              'Quality of services, features, or data quality',
              'The quality, accuracy, or relevance of any algorithmic or AI-based search result or suggestion'
            ),
          ],
        },
        {
          number: '9.2',
          title: 'Exclusion of consequential damages',
          blocks: [
            p('Except where prohibited by law, the Platform operator shall not be liable for:'),
            paren(
              'Indirect, incidental, special, consequential, or punitive damages',
              'Loss of profits, revenue, data, business opportunity, or goodwill',
              'Damages arising from unauthorized access, data breaches, or service interruptions',
              'Third-party claims or losses caused by other members'
            ),
          ],
        },
        {
          number: '9.3',
          title: 'Liability cap',
          blocks: [
            p(
              "To the maximum extent permitted by applicable law, the Platform Operator's aggregate liability arising out of or relating to this Agreement or your use of the Platform shall not exceed the greater of:"
            ),
            paren(
              'the membership fees actually paid by you to the Platform during the twelve (12) months immediately preceding the event giving rise to the claim; or',
              '**USD 100**'
            ),
            p(
              'Nothing in this Agreement shall exclude or limit liability to the extent such exclusion or limitation is prohibited by applicable law.'
            ),
            p(
              'Any separate liability cap applicable to particular categories of claims shall be expressly stated in this Agreement.'
            ),
          ],
        },
        {
          number: '9.4',
          title: 'Third-party content and conduct',
          blocks: [
            p('The Platform is not responsible for:'),
            paren(
              'Content, profiles, or communications of other members',
              'Disputes between members, professional conflicts, or client-professional matters',
              'Misuse of the Platform by other members',
              'Professional negligence, malpractice, or misconduct by member professionals',
              'Third-party services, links, or integrations',
              'The terms, fees, performance, or outcome of any engagement, contract, or professional relationship formed between a User and a Member, which is entered into and conducted independently of, and outside, the Platform',
              'Any User’s reliance on algorithmic or AI-based search results, Member profiles, or introductions provided through the Platform'
            ),
          ],
        },
        {
          number: '9.5',
          title: 'Not professional advice',
          blocks: [
            p(
              'Any articles, guides, regulatory updates, templates, or other content published by the Platform itself (as opposed to Content submitted by Members) is provided for general informational purposes only and does not constitute legal, tax, financial, or other professional advice. Such content is not a substitute for advice from a qualified professional engaged directly by you, and the Platform is not responsible for any action taken or not taken in reliance on it.'
            ),
          ],
        },
      ],
    },
    {
      number: '10',
      title: 'Indemnification',
      subsections: [
        {
          number: '10.1',
          title: 'Indemnification scope',
          blocks: [
            p(
              'You agree to indemnify, defend, and hold harmless the Platform operator, its officers, directors, employees, and agents from any claims, damages, losses, liabilities, and expenses (including legal fees) arising from:'
            ),
            paren(
              'Your violation of this Agreement',
              'Your violation of applicable laws or professional regulations',
              'Your infringement of third-party intellectual property rights',
              'Your content or communications causing harm to third parties',
              "Your misuse of the Platform or other members' information",
              'Professional negligence, breach of confidentiality, or misconduct by you'
            ),
            p(
              'Members additionally agree to indemnify, defend, and hold harmless the Platform operator, its officers, directors, employees, and agents from any claims, damages, losses, liabilities, and expenses (including legal fees) arising out of or related to professional negligence, malpractice, breach of fiduciary duty, or violation of applicable professional conduct rules in connection with services provided to any User or other party.'
            ),
            p(
              'Users additionally agree to indemnify, defend, and hold harmless the Platform operator, its officers, directors, employees, and agents from any claims, damages, losses, liabilities, and expenses (including legal fees) arising out of or related to their engagement of any Member or their misuse of the Platform.'
            ),
          ],
        },
        {
          number: '10.2',
          title: 'Indemnification Procedure',
          blocks: [
            p(
              'A party seeking indemnification shall provide the indemnifying party with reasonably prompt written notice of the relevant claim, if failure to provide prompt notice shall not relieve the indemnifying party of its obligations except to the extent that it is materially prejudiced by such failure.'
            ),
            p(
              'The indemnifying party may assume control of the defense of the claim using counsel reasonably acceptable to the indemnified party.'
            ),
            p(
              "The indemnifying party shall not settle any claim in a manner that imposes admission of liability, monetary obligation or continuing restriction on the indemnified party without the indemnified party's prior written consent."
            ),
            p(
              'The indemnified party shall provide reasonable cooperation in connection with the defense of the claim.'
            ),
          ],
        },
      ],
    },
    {
      number: '11',
      title: 'Termination and suspension',
      subsections: [
        {
          number: '11.1',
          title: 'Termination by the Platform',
          blocks: [
            p('The Platform may immediately suspend or terminate your membership without notice if:'),
            paren(
              'You violate material terms of this Agreement',
              'You engage in fraudulent or illegal conduct',
              'Your credentials are found to be false or misrepresented',
              "You harass, threaten, or violate another member's rights",
              'You breach professional ethics or regulatory standards',
              'You fail to pay applicable membership fees when due',
              'You are ordered to do so by law enforcement or regulatory authority'
            ),
          ],
        },
        {
          number: '11.2',
          title: 'Termination by member',
          blocks: [
            p('You may terminate your membership at any time by submitting a written request. Upon termination:'),
            paren(
              'Your account becomes inactive; and eligible feature/benefits cease',
              'Your profile may remain archived but will not be visible to other members',
              'Your data shall be retained or deleted per the privacy policy and legal obligations',
              'No refunds of membership fees apply'
            ),
          ],
        },
        {
          number: '11.3',
          title: 'Effect of termination',
          blocks: [
            paren(
              'Any licence granted to you under this Agreement to access or use the Platform is revoked.',
              'You must cease use of the Platform immediately',
              'Sections on intellectual property, indemnification, and liability survive termination',
              'The Platform may retain your data as required by law'
            ),
          ],
        },
        {
          number: '11.4',
          title: 'Suspension and Content Restrictions',
          blocks: [
            p(
              'The Platform may, where reasonably necessary and proportionate, temporarily suspend an account or restrict access to particular features where:'
            ),
            paren(
              'the Platform reasonably believes that the user has violated this Agreement;',
              'the account presents a security, fraud or legal risk;',
              'information provided for verification is inaccurate, incomplete or requires further verification;',
              "the user's conduct creates a risk of harm to other Users, Members or the Platform;",
              'suspension is required by applicable law or a regulatory authority; or',
              'fees remain unpaid.'
            ),
            p(
              'Where reasonably practicable, the Platform will notify the affected User of the suspension and, where appropriate, provide an opportunity to remedy the relevant issue.'
            ),
            p(
              'The Platform may immediately restrict access where immediate action is reasonably necessary to protect Users, Members, the Platform or comply with law.'
            ),
          ],
        },
        {
          number: '11.5',
          title: 'Account deletion',
          blocks: [
            p(
              "Account deletion is distinct from the termination or suspension of a Member's paid membership under this Section 11. A User or Member may request deletion of their account and associated personal data at any time by using the account-deletion option in account settings, where available, or by submitting a written request to the Platform's support contact (admin@growxq.com ) in Section 18."
            ),
            p('On receiving a valid deletion request, the Platform will:'),
            paren(
              "Deactivate the account and remove the associated profile from the Platform's directory and search results within no less than 30 business days.",
              "Permanently delete the account holder's personal data from active systems within **one** **calendar month** days thereafter, except as set out below.",
              'Not treat deletion as retroactively withdrawing consent for, or affecting the validity of, anything lawfully done with the data before the request was received'
            ),
            p('Effect on content and messages. Deleting an account does not automatically delete:'),
            paren(
              "messages or Proposals the account holder sent to another User or Member, which may remain visible to the recipient as part of the recipient's own records;",
              "reviews, testimonials, or other content that has been incorporated into another user's profile or public page; or",
              'aggregated or anonymized data that no longer identifies the account holder, which the Platform may retain and use as permitted under Section 6.2. Content the account holder solely controls (for example, a member’s own profile and articles) will be removed or anonymized as part of deletion.',
              '**Retained data:** Notwithstanding deletion, the Platform may retain certain data for as long as reasonably necessary to comply with legal, regulatory, tax, or accounting obligations, to establish, exercise, or defend legal claims, to enforce this Agreement, to maintain security and prevent fraud, or as otherwise permitted under applicable data protection law, including the Digital Personal Data Protection Act, 2023. Retained data will be limited to what is necessary for these purposes and will not be used for any other purpose.',
              'Deletion is generally irreversible once completed. Deletion does not affect obligations that survive termination under Section 11.3, and does not discharge any fees, indemnities, or liabilities that accrued before the deletion request.'
            ),
          ],
        },
      ],
    },
    {
      number: '12',
      title: 'Dispute resolution',
      subsections: [
        {
          number: '12.1',
          title: 'Informal resolution',
          blocks: [
            p('Before initiating formal proceedings, you agree to:'),
            paren(
              'Contact the Platform with written notice of the dispute, including detailed description and requested resolution',
              'Provide the Platform 30 days to respond and attempt resolution'
            ),
          ],
        },
        {
          number: '12.2',
          title: 'Arbitration',
          blocks: [
            paren(
              'Any dispute, controversy or claim arising out of or relating to this Agreement including its existence, validity, interpretation, performance, breach or termination, shall be finally resolved by binding arbitration administered by the concerned council of arbitration in accordance with its rules then in force.',
              'Arbitration shall be seated in India',
              'The arbitrator(s) shall apply the law specified in section 2.2',
              'The language of the arbitration shall be **English**.',
              'Each party bears its own costs unless the arbitrator orders otherwise',
              'Arbitration award shall be final and binding on the parties, subject to rights available under applicable law.'
            ),
          ],
        },
        {
          number: '12.3',
          title: 'Exception for injunctive relief',
          blocks: [
            p(
              'Either party may seek temporary restraining orders or injunctions in court to prevent irreparable harm or enforce intellectual property rights, without waiving arbitration.'
            ),
          ],
        },
      ],
    },
    {
      number: '13',
      title: 'Modifications to Agreement',
      subsections: [
        {
          number: '13.1',
          title: 'Changes to terms',
          blocks: [
            p(
              'The Platform may modify this Agreement at any time by posting updates. Material changes shall be communicated 30 days in advance via email or Platform notification.'
            ),
          ],
        },
        {
          number: '13.2',
          title: 'Continued use',
          blocks: [
            p(
              'Continued use of the Platform after modification constitutes acceptance of updated terms. f you do not agree to the revised Agreement, you must stop using the Platform and, where applicable, terminate your membership.'
            ),
          ],
        },
      ],
    },
    {
      number: '14',
      title: 'Restrictions and compliance',
      subsections: [
        {
          number: '14.1',
          title: 'Export and sanctions compliance',
          blocks: [
            p('The Platform complies with export controls and sanctions laws. You must not:'),
            paren(
              'Use the Platform in sanctioned countries or territories',
              'Access the Platform on behalf of sanctioned individuals or entities',
              'Violate anti-money laundering (AML) or know-your-customer (KYC) regulations'
            ),
          ],
        },
        {
          number: '14.2',
          title: 'Age restriction',
          blocks: [
            p(
              'The Platform is restricted to individuals who have attained 18 years of age or older. If you are under 18, you must not use the Platform.'
            ),
          ],
        },
      ],
    },
    {
      number: '15',
      title: 'Notices and communication',
      subsections: [
        {
          number: '15.1',
          title: 'Notice methods',
          blocks: [
            p('Legal notices shall be provided via:'),
            paren(
              'Email to the address registered with your account',
              'In-app notifications and alerts',
              'Registered post to your registered address',
              'Public posting on the Platform (for notices to all members)'
            ),
          ],
        },
        {
          number: '15.2',
          title: 'Effective date of notice',
          blocks: [
            p('Notices are effective upon:'),
            paren(
              'Transmission (for email)',
              'First access by user (for in-app messages)',
              'Receipt (for postal mail)',
              'Publication (for public notices)'
            ),
          ],
        },
      ],
    },
    {
      number: '16',
      title: 'Member benefits and features',
      subsections: [
        {
          number: '16.1',
          title: 'Member benefits',
          blocks: [
            p('Members receive:'),
            paren(
              '**Verified professional badge** – displayed badge confirming credential verification',
              '**Enhanced visibility** – profile appears in search results and recommendations',
              '**Advanced search filters** – filter by specialization, location, years of experience, specific practice areas',
              '**Unlimited messaging** – direct messaging with other premium members without limits',
              '**Profile analytics** – view who viewed your profile, track engagement metrics',
              '**Content prioritization** – posted content receives priority in feeds and search',
              '**Professional endorsements** – ability to endorse and be endorsed by verified professionals',
              '**Webinar and event access** – exclusive access to professional development webinars/seminars and networking events',
              '**Priority support** – dedicated customer support with faster response times',
              '**Professional development resources** – access to templates, guides, and regulatory updates'
            ),
          ],
        },
      ],
    },
    {
      number: '17',
      title: 'Governing provisions',
      subsections: [
        {
          number: '17.1',
          title: 'Entire Agreement',
          blocks: [
            p(
              'This Agreement, together with the Privacy Policy and any other policies expressly incorporated by reference, constitutes the entire Agreement between you and the Platform regarding your access to and use of the Platform and supersedes all prior agreements, understandings, and communications relating to such subject matter.'
            ),
            p(
              'In the event of a conflict between this Agreement and a policy incorporated by reference, this Agreement shall prevail unless the relevant policy expressly states that it is intended to override a specific provision of this Agreement.'
            ),
          ],
        },
        {
          number: '17.2',
          title: 'Severability',
          blocks: [
            p(
              'If any provision of this Agreement is found invalid or unenforceable by a court, that provision shall be modified to the minimum extent necessary to make it valid, or if not possible, severed. Remaining provisions continue in full force.'
            ),
          ],
        },
        {
          number: '17.3',
          title: 'Waiver',
          blocks: [
            p(
              'Failure by the Platform to enforce any provision does not constitute waiver of that right. Waiver of any breach does not waive subsequent breaches.'
            ),
          ],
        },
        {
          number: '17.4',
          title: 'Assignment',
          blocks: [
            p(
              'You may not assign this Agreement or your rights without Platform written consent. The Platform may assign this Agreement to affiliates or successors without notice.'
            ),
          ],
        },
        {
          number: '17.5',
          title: 'Relationship of parties',
          blocks: [
            p(
              'This Agreement does not create a partnership, joint venture, or agency relationship between you and the Platform. No party is authorized to bind the other.'
            ),
          ],
        },
        {
          number: '17.6',
          title: 'Force majeure',
          blocks: [
            p(
              'Neither party shall be liable for any delay or failure to perform its obligations under this Agreement (other than payment obligations) resulting from causes beyond its reasonable control, including acts of God, natural disaster, war, terrorism, civil unrest, labor disputes, governmental action, internet or telecommunications failures, or failures of third-party hosting, payment, or infrastructure providers.'
            ),
          ],
        },
        {
          number: '17.7',
          title: 'Electronic Acceptance',
          blocks: [
            p(
              'This Agreement may be accepted electronically, including by clicking an “I Agree”, “Accept” or substantially similar button, completing an electronic acceptance process, or using the Platform after being presented with this Agreement where such use constitutes acceptance under applicable law.'
            ),
            p(
              'Electronic records of acceptance, account activity and communications maintained by the Platform shall constitute evidence of acceptance and use of the Platform, subject to applicable law.'
            ),
          ],
        },
      ],
    },
    {
      number: '18',
      title: 'Contact and support',
      blocks: [p('For questions, complaints, or support requests, contact email: ask@growxq.com')],
    },
    {
      number: '19',
      title: 'Acknowledgment',
      blocks: [
        p('By clicking "I agree" or continuing to use the Platform, you acknowledge that:'),
        paren(
          'You have read this entire Agreement',
          'You understand and accept all terms and conditions',
          'You have had the opportunity to consult with legal counsel',
          'You are legally authorized to enter into this Agreement',
          'You agree to be bound by all terms herein'
        ),
      ],
    },
  ],
};
