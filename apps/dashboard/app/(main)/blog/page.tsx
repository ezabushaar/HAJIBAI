import { BlogIndex } from "@/components/site/blog";
import { SiteShell } from "@/components/site/shell";
import { Container, LinkButton, Section } from "@/components/site/ui";
import { BLOG } from "@/lib/blog-content";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("en", "/blog", "Practical guides to answering business calls", "Guides for local businesses on the phone: greetings, messages, after-hours calls, serving callers in English and Arabic, and how an AI receptionist fits in.", { enOnly: true });

export default function BlogPage() {
  const posts = BLOG.map(({ html: _h, toc: _t, ...rest }) => rest);
  const ld = { "@context": "https://schema.org", "@type": "Blog", name: "HAJIB.AI guides", url: "https://hajib.ai/blog", blogPost: BLOG.map((p) => ({ "@type": "BlogPosting", headline: p.title, url: `https://hajib.ai/blog/${p.slug}`, datePublished: p.date })) };
  return (
    <SiteShell locale="en" path="/blog">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <section className="bg-canvas pb-10 pt-14 sm:pt-20">
        <Container>
          <h1 className="max-w-[20ch] text-[38px] font-bold tracking-[-0.045em] leading-[1.04] sm:text-[52px]">Practical guides to answering business calls</h1>
          <p className="mt-4 max-w-[62ch] text-[18px] leading-[1.6] text-slate">Greetings, messages, after-hours calls, serving callers in English and Arabic, and how an AI receptionist fits in. Written for owners, in English.</p>
        </Container>
      </section>
      <Section tone="canvas" className="!pt-0">
        <BlogIndex posts={posts} />
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-ink p-6 text-white sm:p-8">
          <p className="text-[20px] font-semibold">Hear how Hajib answers a call.</p>
          <div className="flex gap-3"><LinkButton href="/demo">Try the live demo</LinkButton><LinkButton href="/signup" variant="outlineDark">Start free trial</LinkButton></div>
        </div>
      </Section>
    </SiteShell>
  );
}
