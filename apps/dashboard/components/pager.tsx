import Link from "next/link";
import { btnSmall } from "@/components/ui";

// Previous and next links under a list. Hidden when everything fits on one page.
export function Pager({ page, pages, href, label }: { page: number; pages: number; href: (page: number) => string; label?: string }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm text-neutral-600">
      <span>
        Page <span className="font-mono tabular-nums">{page}</span> of <span className="font-mono tabular-nums">{pages}</span>
        {label ? <span className="sr-only">, {label}</span> : null}
      </span>
      <span className="flex gap-2">
        {page > 1 ? <Link href={href(page - 1)} className={btnSmall} rel="prev">Newer</Link> : null}
        {page < pages ? <Link href={href(page + 1)} className={btnSmall} rel="next">Older</Link> : null}
      </span>
    </nav>
  );
}
