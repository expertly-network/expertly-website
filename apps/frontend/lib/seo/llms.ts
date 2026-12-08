import { BRAND_PATH } from '@/lib/brand-assets';
import { FAQ_MEMBERSHIP } from '@/lib/faq';
import { LIBRARY_PATH, TECHNOLOGY_PATH, TOOLS_PATH } from '@/lib/routes';

// /llms.txt (llmstxt.org): a plain-markdown guide for AI engines to what GrowXQ is and where its
// content lives. Every sentence is copy already published on the site (page descriptions and FAQ
// answers), so it never makes a claim the site doesn't; change it together with that copy.

function faqAnswer(question: string): string {
  return FAQ_MEMBERSHIP.find((e) => e.q === question)?.a ?? '';
}

export function llmsText(site: string): string {
  const link = (label: string, path: string, note: string) => `- [${label}](${site}${path}): ${note}`;
  return [
    '# GrowXQ',
    '',
    '> The growth platform for independent and mid-size finance and tax firms: trusted AI tools, practical training and a global network.',
    '',
    faqAnswer('Who can join GrowXQ?'),
    '',
    faqAnswer('How are members onboarded?'),
    '',
    '## Main sections',
    '',
    link(
      'Members',
      '/members',
      'Consult verified finance, tax & law counsel. Every practitioner is individually credential-verified and peer-reviewed.'
    ),
    link(
      'Library',
      LIBRARY_PATH,
      'Peer-reviewed analysis and expert commentary from verified finance, tax & law professionals.'
    ),
    link(
      'Events',
      '/events',
      'Conferences, summits, and professional meetings curated for the GrowXQ network: in person or online.'
    ),
    link(
      'Membership',
      '/membership',
      'One flat membership fee for AI tools and training, reach to new clients, a vetted global network and curated tools, with zero commission on any work you win.'
    ),
    link(
      'Technology',
      TECHNOLOGY_PATH,
      'Short videos on AI, drafting, Excel and data privacy for finance, tax & law professionals.'
    ),
    link(
      'Tools',
      TOOLS_PATH,
      'Exclusive discounts on the software and services finance, tax & law professionals use, negotiated for GrowXQ members.'
    ),
    link(
      'Common questions',
      '/faq',
      'Answers about GrowXQ membership, who can join, what it costs, and how clients find and contact verified finance, tax and legal experts.'
    ),
    '',
    '## Key facts',
    '',
    `- Pricing: ${faqAnswer('What does membership cost?')}`,
    `- Membership: ${faqAnswer('Can firms or organisations join GrowXQ?')}`,
    '- Contact: ask@growxq.com',
    '',
    '## Optional',
    '',
    link('Sitemap', '/sitemap.xml', 'every public page, article and member profile.'),
    link(
      'Brand assets',
      BRAND_PATH,
      'Download the GrowXQ logo and icon, and find our colours, typefaces and usage guidelines.'
    ),
    '',
  ].join('\n');
}
