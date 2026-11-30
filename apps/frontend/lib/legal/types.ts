// Shape of a legal document rendered by components/legal/LegalDocument.tsx. The text is the
// documents' wording verbatim (they used to be PDFs in Storage); only the layout is ours.
//
// Inline markup inside any string: `**bold**`. Email addresses are linked automatically.

export type LegalListMarker = 'bullet' | 'alpha' | 'alpha-paren';

/** A list item with its own nested content (e.g. a lettered clause that contains a bullet list). */
export interface LegalListItem {
  text: string;
  blocks: LegalBlock[];
}

export type LegalBlock =
  | { kind: 'p'; text: string }
  | {
      kind: 'list';
      /** `alpha` renders a), b); `alpha-paren` renders (a), (b). */
      marker: LegalListMarker;
      items: (string | LegalListItem)[];
    }
  | { kind: 'table'; head: string[]; rows: string[][] }
  /** Small print under a section, e.g. a footnote the text refers to with a superscript. */
  | { kind: 'note'; text: string };

export interface LegalSubsection {
  number: string;
  title: string;
  blocks: LegalBlock[];
}

export interface LegalSection {
  number: string;
  title: string;
  /** Text before the subsections (or the whole section when it has none). */
  blocks?: LegalBlock[];
  subsections?: LegalSubsection[];
  /** Text that closes the section after its subsections. */
  after?: LegalBlock[];
}

export interface LegalDoc {
  slug: string;
  /** Short name for links and the document switcher. */
  label: string;
  /** The document's own heading. */
  title: string;
  /** Line shown above the heading, when the document names an entity there (e.g. "GrowXQ Inc"). */
  issuer?: string;
  /** Meta description. */
  description: string;
  intro?: LegalBlock[];
  sections: LegalSection[];
}
