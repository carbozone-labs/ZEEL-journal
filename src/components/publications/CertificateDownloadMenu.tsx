"use client";

import { useState } from "react";
import { Award, Download } from "lucide-react";

interface AuthorOption {
  authorOrder: number;
  fullName: string;
}

export function CertificateDownloadMenu({
  articleId,
  authors,
}: {
  articleId: string;
  authors: AuthorOption[];
}) {
  const [selectedOrder, setSelectedOrder] = useState(
    authors[0]?.authorOrder ?? 1
  );

  const downloadHref = `/api/articles/${encodeURIComponent(
    articleId
  )}/certificate?authorOrder=${selectedOrder}`;

  return (
    <div className="liquid-pill inline-flex flex-wrap items-center gap-2 bg-gold-50/90 border border-gold-100 rounded-full px-3.5 py-1.5">
      <Award className="w-4 h-4 text-gold-700 shrink-0" aria-hidden="true" />
      <select
        value={selectedOrder}
        onChange={(e) => setSelectedOrder(Number(e.target.value))}
        aria-label="Select author for publication certificate"
        className="text-xs font-medium bg-white border border-slate-300 rounded-full px-2.5 py-1 text-navy"
      >
        {authors.map((a) => (
          <option key={a.authorOrder} value={a.authorOrder}>
            {a.fullName}
          </option>
        ))}
      </select>
      <a
        href={downloadHref}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-navy hover:bg-navy-600 text-white text-xs font-semibold transition-colors"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Download Certificate</span>
      </a>
    </div>
  );
}
