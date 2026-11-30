import Link from 'next/link';
import type { ReactNode } from 'react';
import { Eyebrow } from '@/components/ui';
import { LEGAL_DOCS, legalPath, type LegalBlock, type LegalDoc, type LegalSection } from '@/lib/legal';

// Renders one legal document: the switcher between the documents, the heading, an "On this page"
// list of sections (a sticky side column on desktop) and the text. Server-rendered, no client JS.

const EMAIL = '[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)+';
// One capture group, so split() returns the plain runs with each match in between.
const INLINE = new RegExp(`(\\*\\*[^*]+\\*\\*|${EMAIL})`);
const IS_EMAIL = new RegExp(`^${EMAIL}$`);

/** `**bold**` and email addresses → markup; everything else stays plain text. */
function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(INLINE).map((part, i) => {
        if (!part) return null;
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={i} className="font-medium text-ink">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (IS_EMAIL.test(part)) {
          return (
            <a key={i} href={`mailto:${part}`} className="text-accent underline underline-offset-2 hover:text-ink">
              {part}
            </a>
          );
        }
        return part;
      })}
    </>
  );
}

const letter = (i: number) => String.fromCharCode(97 + i);

function Blocks({ blocks }: { blocks: LegalBlock[] }) {
  return (
    <>
      {blocks.map((block, i) => (
        <Block key={i} block={block} />
      ))}
    </>
  );
}

function Block({ block }: { block: LegalBlock }) {
  switch (block.kind) {
    case 'p':
      return (
        <p>
          <Inline text={block.text} />
        </p>
      );
    case 'note':
      return (
        <p className="border-t border-line pt-3 text-caption text-ink-3">
          <Inline text={block.text} />
        </p>
      );
    case 'list':
      return (
        <ul className="flex flex-col gap-2.5">
          {block.items.map((item, i) => {
            const text = typeof item === 'string' ? item : item.text;
            const marker =
              block.marker === 'bullet' ? null : block.marker === 'alpha' ? `${letter(i)})` : `(${letter(i)})`;
            return (
              <li key={i} className="flex gap-3">
                {marker ? (
                  <span aria-hidden="true" className="w-7 flex-none tabular-nums text-ink-3">
                    {marker}
                  </span>
                ) : (
                  <span aria-hidden="true" className="mt-[11px] h-1.5 w-1.5 flex-none rounded-full bg-accent" />
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-3">
                  <span>
                    <Inline text={text} />
                  </span>
                  {typeof item !== 'string' && <Blocks blocks={item.blocks} />}
                </div>
              </li>
            );
          })}
        </ul>
      );
    case 'table':
      return (
        <>
          {/* Phones: one card per row, each value under its column name. */}
          <div className="flex flex-col gap-3 sm:hidden">
            {block.rows.map((row, r) => (
              <dl key={r} className="flex flex-col gap-2 rounded-xl border border-line p-4">
                {row.map((cell, c) => (
                  <div key={c} className={c === 0 ? 'text-ink' : ''}>
                    {c > 0 && <dt className="text-label uppercase tracking-[0.08em] text-ink-3">{block.head[c]}</dt>}
                    <dd className={c === 0 ? 'font-medium' : ''}>{cell}</dd>
                  </div>
                ))}
              </dl>
            ))}
          </div>
          <div className="hidden overflow-hidden rounded-xl border border-line sm:block">
            <table className="w-full border-collapse text-left text-sm leading-6">
              <thead className="bg-bg-alt">
                <tr>
                  {block.head.map((h) => (
                    <th key={h} scope="col" className="px-4 py-3 align-bottom font-medium text-ink">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, r) => (
                  <tr key={r} className="border-t border-line">
                    {row.map((cell, c) =>
                      c === 0 ? (
                        <th key={c} scope="row" className="px-4 py-3 align-top font-medium text-ink">
                          {cell}
                        </th>
                      ) : (
                        <td key={c} className="px-4 py-3 align-top">
                          {cell}
                        </td>
                      )
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      );
  }
}

const sectionId = (number: string) => `section-${number.replace('.', '-')}`;

function Section({ section }: { section: LegalSection }) {
  return (
    <section id={sectionId(section.number)} className="flex scroll-mt-24 flex-col gap-4">
      <h2 className="flex gap-3 text-title text-ink">
        <span className="w-7 flex-none font-mono text-base text-accent">{section.number}.</span>
        <span>{section.title}</span>
      </h2>
      {section.blocks && <Blocks blocks={section.blocks} />}
      {section.subsections?.map((sub) => (
        <div key={sub.number} id={sectionId(sub.number)} className="mt-2 flex scroll-mt-24 flex-col gap-4">
          <h3 className="font-medium text-ink">
            <span className="mr-2 font-mono text-sm text-ink-3">{sub.number}</span>
            {sub.title}
          </h3>
          <Blocks blocks={sub.blocks} />
        </div>
      ))}
      {section.after && <Blocks blocks={section.after} />}
    </section>
  );
}

function DocSwitcher({ current }: { current: string }) {
  return (
    <nav aria-label="Legal documents" className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
        {LEGAL_DOCS.map((doc) => {
          const active = doc.slug === current;
          return (
            <li key={doc.slug}>
              <Link
                href={legalPath(doc.slug)}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full border px-4 text-sm transition-colors sm:min-h-0 sm:py-2 ${
                  active ? 'border-ink bg-ink text-bg' : 'border-line-2 text-ink-2 hover:border-ink'
                }`}
              >
                {doc.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function OnThisPage({ doc }: { doc: LegalDoc }) {
  return (
    <nav aria-label="On this page" className="sticky top-24 hidden max-h-[calc(100vh-8rem)] overflow-y-auto lg:block">
      <p className="text-eyebrow uppercase tracking-[0.12em] text-ink-3">On this page</p>
      <ol className="mt-4 flex flex-col gap-2.5 border-l border-line">
        {doc.sections.map((s) => (
          <li key={s.number}>
            <a
              href={`#${sectionId(s.number)}`}
              className="-ml-px block border-l border-transparent pl-4 text-sm leading-5 text-ink-3 transition-colors hover:border-ink hover:text-ink"
            >
              {s.number}. {s.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function LegalDocument({ doc }: { doc: LegalDoc }): ReactNode {
  return (
    <div className="flex flex-col gap-8 sm:gap-12">
      <header className="flex flex-col gap-6">
        <DocSwitcher current={doc.slug} />
        <div className="flex flex-col gap-4">
          <Eyebrow>{doc.issuer ?? 'Legal'}</Eyebrow>
          <h1 className="font-brand max-w-[22ch] text-heading text-ink sm:text-section-title">{doc.title}</h1>
        </div>
      </header>

      <div className="lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-16">
        <OnThisPage doc={doc} />
        <article className="flex max-w-[760px] flex-col gap-10 text-base leading-7 text-ink-2">
          {doc.intro && (
            <div className="flex flex-col gap-4 text-lede text-ink-2">
              <Blocks blocks={doc.intro} />
            </div>
          )}
          {doc.sections.map((section) => (
            <Section key={section.number} section={section} />
          ))}
        </article>
      </div>
    </div>
  );
}
