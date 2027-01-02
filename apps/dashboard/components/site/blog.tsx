"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { BlogPost } from "@/lib/blog-content";
import { TOPICS, topicOf } from "@/lib/site/blog-topics";

// Blog index: search and topic chips over the guides. English only.

export function BlogIndex({ posts }: { posts: Array<Omit<BlogPost, "html" | "toc">> }) {
  const [q, setQ] = useState("");
  const [topic, setTopic] = useState("All");
  const shown = useMemo(() => posts.filter((p) => (topic === "All" || topicOf(p.slug) === topic) && (!q || `${p.title} ${p.description} ${p.tags.join(" ")}`.toLowerCase().includes(q.toLowerCase()))), [posts, q, topic]);
  const chip = (on: boolean) => `inline-flex min-h-11 items-center rounded-xl border px-4 text-[15px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${on ? "border-ink bg-mint" : "border-line bg-white hover:border-ink/40"}`;
  return (
    <div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label="Topics" className="flex flex-wrap gap-2">
          {["All", ...TOPICS.map(([t]) => t)].map((t) => <button key={t} type="button" aria-pressed={topic === t} onClick={() => setTopic(t)} className={chip(topic === t)}>{t}</button>)}
        </div>
        <label className="flex min-w-[260px] flex-col text-[14px] font-semibold text-slate">
          Search guides
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} className="mt-1 min-h-11 rounded-xl border border-line bg-white px-3 text-[16px] font-normal text-ink focus-visible:outline-2 focus-visible:outline-teal-700" />
        </label>
      </div>
      <p role="status" className="mt-4 text-[15px] text-slate">{shown.length} {shown.length === 1 ? "guide" : "guides"}</p>
      {shown.length === 0 ? (
        <p className="mt-6 text-[16px]">No matching guides. <button type="button" onClick={() => { setQ(""); setTopic("All"); }} className="font-semibold text-teal-800 underline underline-offset-4">Clear filters</button></p>
      ) : null}
      <ul className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {shown.map((p) => (
          <li key={p.slug}>
            <Link href={`/blog/${p.slug}`} className="flex h-full flex-col rounded-2xl border border-line bg-white p-5 hover:border-ink/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
              <span className="text-[13px] font-semibold text-teal-800">{topicOf(p.slug)}</span>
              <span className="mt-2 text-[19px] font-semibold leading-snug">{p.title}</span>
              <span className="mt-2 flex-1 text-[15px] leading-[1.55] text-slate">{p.description}</span>
              <span className="mt-4 text-[14px] text-slate">{p.minutes} min read</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
