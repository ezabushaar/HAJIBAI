import Link from "next/link";
import { notFound } from "next/navigation";
import { topicOf } from "@/lib/site/blog-topics";
import { SiteShell } from "@/components/site/shell";
import { Container, Crumbs, LinkButton } from "@/components/site/ui";
import { BLOG } from "@/lib/blog-content";
import { pageMeta } from "@/lib/seo";

// One guide: shared header and footer, contents list, a short trial bridge after the article.
export const dynamicParams = false;
export function generateStaticParams() { return BLOG.map((p) => ({ slug: p.slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const post = BLOG.find((x) => x.slug === slug);
  if (!post) return {};
  return pageMeta("en", `/blog/${slug}`, post.title, post.description, { enOnly: true });
}

const date = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

export default async function Post({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = BLOG.find((x) => x.slug === slug);
  if (!p) notFound();
  const topic = topicOf(p.slug);
  const related = [...BLOG.filter((q) => q.slug !== p.slug && topicOf(q.slug) === topic), ...BLOG.filter((q) => q.slug !== p.slug && topicOf(q.slug) !== topic)].slice(0, 3);
  const url = `https://hajib.ai/blog/${p.slug}`;
  const ld = [
    { "@context": "https://schema.org", "@type": "BlogPosting", headline: p.title, description: p.description, datePublished: p.date, dateModified: p.updated, mainEntityOfPage: url, url, wordCount: p.words, inLanguage: "en", author: { "@type": "Organization", name: "HAJIB.AI", url: "https://hajib.ai" }, publisher: { "@type": "Organization", name: "HAJIB.AI", url: "https://hajib.ai" } },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: "https://hajib.ai" }, { "@type": "ListItem", position: 2, name: "Guides", item: "https://hajib.ai/blog" }, { "@type": "ListItem", position: 3, name: p.title, item: url }] },
  ];
  return (
    <SiteShell locale="en" path={`/blog/${p.slug}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <article className="bg-white pb-16 pt-10 sm:pt-14">
        <Container>
          <Crumbs items={[["Home", "/"], ["Guides", "/blog"], [topic]]} />
          <h1 className="mt-6 max-w-[24ch] text-[34px] font-bold leading-[1.08] tracking-[-0.04em] sm:text-[46px]">{p.title}</h1>
          <p className="mt-4 max-w-[65ch] text-[19px] leading-[1.6] text-slate">{p.description}</p>
          <p className="mt-4 text-[15px] text-slate">HAJIB.AI, published <time dateTime={p.date}>{date(p.date)}</time>{p.updated !== p.date ? <>, updated <time dateTime={p.updated}>{date(p.updated)}</time></> : null}, {p.minutes} min read</p>
          <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,72ch)_240px] lg:justify-between">
            <div className="hj-prose" dangerouslySetInnerHTML={{ __html: p.html }} />
            <nav aria-label="On this page" className="hidden lg:block">
              <div className="sticky top-24">
                <p className="text-[14px] font-semibold text-slate">On this page</p>
                <ol className="mt-3 space-y-2 text-[15px]">{p.toc.map((t) => <li key={t.id}><a href={`#${t.id}`} className="text-slate hover:text-ink">{t.text}</a></li>)}</ol>
              </div>
            </nav>
          </div>
          <div className="mt-12 max-w-[72ch] rounded-2xl bg-canvas p-6">
            <p className="text-[19px] font-semibold">Try Hajib on your own calls</p>
            <p className="mt-2 text-[16px] text-slate">Hajib answers your business phone in English and Arabic. 14 days or 50 calls, no card.</p>
            <div className="mt-4 flex flex-wrap gap-3"><LinkButton href="/signup" variant="ink">Start free trial</LinkButton><LinkButton href="/demo" variant="outline">Hear a sample</LinkButton></div>
          </div>
          <section aria-label="Related guides" className="mt-14">
            <h2 className="text-[24px] font-semibold">Keep reading</h2>
            <ul className="mt-4 grid gap-4 md:grid-cols-3">{related.map((r) => <li key={r.slug}><Link href={`/blog/${r.slug}`} className="block h-full rounded-2xl border border-line p-5 hover:border-ink/40"><span className="text-[17px] font-semibold">{r.title}</span><span className="mt-2 block text-[14px] text-slate">{r.minutes} min read</span></Link></li>)}</ul>
          </section>
        </Container>
      </article>
    </SiteShell>
  );
}
