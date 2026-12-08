// A schema.org structured-data block. Non-executing (type="application/ld+json"), so it needs no CSP
// nonce; `<` is escaped so no string inside the data can close the tag.
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
