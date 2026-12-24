import Link from "next/link";
import { ArrowRight, Calendar, FileText } from "lucide-react";
import { getPublishedBlogs } from "@backend/data/publications-data";
import { SectionHeading } from "@frontend/components/ui/SectionHeading";

export const dynamic = "force-dynamic";

function formatDate(d: Date) {
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

export default async function BlogsPage() {
  const posts = await getPublishedBlogs();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <SectionHeading
        eyebrow="Scholarly Insights"
        title="Academic Blogs & Author Guides"
        subtitle="Practical guidance on research methodology, multilingual publishing, and peer-review best practices."
      />

      {posts.length === 0 ? (
        <div className="liquid-glass rounded-2xl p-8 text-center text-sm text-slate-600">
          No blog articles published yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {posts.map((post) => (
            <article
              key={post.id}
              className="liquid-glass-card rounded-2xl p-6 flex flex-col justify-between gap-4"
            >
              <div className="relative z-10 space-y-3">
                {post.coverImageUrl && (
                  <Link href={`/blogs/${post.slug}`} tabIndex={-1} aria-hidden="true">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={post.coverImageUrl}
                      alt={post.title}
                      width={1200}
                      height={630}
                      loading="lazy"
                      className="w-full h-auto aspect-[1200/630] object-cover rounded-xl border border-navy-100"
                    />
                  </Link>
                )}
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Calendar className="w-3.5 h-3.5 text-gold-600" />
                  <time dateTime={post.publishedAt.toISOString()}>
                    {formatDate(post.publishedAt)}
                  </time>
                  {post.pdfUrl && (
                    <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-emeraldAction-50 px-2 py-0.5 text-[11px] font-semibold text-emeraldAction-700">
                      <FileText className="w-3 h-3" /> PDF
                    </span>
                  )}
                </div>
                <h3 className="text-base sm:text-lg font-serif font-semibold text-navy leading-normal">
                  <Link
                    href={`/blogs/${post.slug}`}
                    className="hover:text-gold-600 transition-colors"
                  >
                    {post.title}
                  </Link>
                </h3>
                <p className="text-base text-slate-600 leading-relaxed">
                  {post.excerpt}
                </p>
              </div>

              <Link
                href={`/blogs/${post.slug}`}
                className="relative z-10 inline-flex items-center gap-1.5 text-sm font-semibold text-emeraldAction hover:text-emeraldAction-700"
              >
                <span>Read Full Article</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
