import type { ReactNode } from "react";

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>;
    if (/^`[^`]+`$/.test(part)) return <code key={i} className="font-mono text-[12.5px] text-lead">{part.slice(1, -1)}</code>;
    return part;
  });
}

/** Renders the small Markdown subset that `buildSpec` writes. */
export function SpecView({ markdown }: { markdown: string }) {
  return (
    <article className="max-w-3xl px-5 py-5 sm:px-8">
      {markdown.split("\n").map((line, i) => {
        if (!line.trim()) return null;
        if (line.startsWith("# ")) return <h1 key={i} className="mb-2 text-xl font-semibold">{line.slice(2)}</h1>;
        if (line.startsWith("## ")) return <h2 key={i} className="mt-7 mb-2 border-b border-line pb-1.5 text-[15px] font-semibold">{line.slice(3)}</h2>;
        const bullet = line.match(/^( *)- (\[ \] )?(.*)$/);
        if (bullet) {
          return (
            <p key={i} className="flex gap-2.5 py-0.5" style={{ paddingLeft: bullet[1].length * 8 }}>
              <span aria-hidden="true" className={bullet[2] ? "mt-1 size-3 flex-none rounded-[3px] border border-dim" : "text-dim"}>{bullet[2] ? "" : "–"}</span>
              <span className="min-w-0 wrap-anywhere">{inline(bullet[3])}</span>
            </p>
          );
        }
        return <p key={i} className="text-dim">{inline(line)}</p>;
      })}
    </article>
  );
}
