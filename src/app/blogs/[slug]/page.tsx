import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Download, FileText } from "lucide-react";
import { getBlogBySlug } from "@backend/data/publications-data";
import { sanitizeRichText } from "@backend/utils/sanitize";

export const dynamic = "force-dynamic";

function formatDate(d: Date) {
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogBySlug(slug);
  if (!post) return {};
  return {
    title: post.seoTitle || post.title,
    description: post.seoDescription || post.excerpt,
    openGraph: post.coverImageUrl ? { images: [post.coverImageUrl] } : undefined,
  };
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getBlogBySlug(slug);

  if (!post) {
    notFound();
  }

  // Articles are stored as HTML. Older plain-text posts (created before HTML
  // support) are still rendered as paragraphs.
  const isHtml = /<\/?[a-z][\s\S]*>/i.test(post.content);
  const html = isHtml ? sanitizeRichText(post.content) : null;
  const paragraphs = isHtml ? [] : post.content.split(/\n\n+/);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
      <Link
        href="/blogs"
        className="liquid-pill inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/80 text-sm font-semibold text-navy hover:text-gold-600"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Academic Blogs</span>
      </Link>

      <article className="liquid-glass rounded-2xl p-6 sm:p-10 space-y-5">
        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <Calendar className="w-3.5 h-3.5 text-gold-600" />
          <span>
            Published{" "}
            <time dateTime={post.publishedAt.toISOString()}>
              {formatDate(post.publishedAt)}
            </time>
          </span>
        </div>

        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-navy leading-snug">
          {post.title}
        </h1>

        <p className="text-base font-medium text-slate-600 border-l-4 border-gold pl-4 leading-relaxed">
          {post.excerpt}
        </p>

        {post.coverImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.coverImageUrl}
            alt={post.title}
            width={1200}
            height={630}
            className="w-full h-auto aspect-[1200/630] object-cover rounded-xl border border-navy-100"
          />
        )}

        {post.pdfUrl && (
          <a
            href={post.pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-emeraldAction/30 bg-emeraldAction-50 px-4 py-2.5 text-sm font-semibold text-emeraldAction-700 hover:bg-emeraldAction-100 transition-colors"
          >
            <FileText className="w-4 h-4" />
            <span className="truncate max-w-[16rem] sm:max-w-md">
              {post.pdfName || "Download PDF"}
            </span>
            <Download className="w-4 h-4" />
          </a>
        )}

        {html ? (
          <div
            className="blog-content pt-2"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <div className="space-y-4 pt-2 text-base text-slate-700 leading-relaxed">
            {paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}
