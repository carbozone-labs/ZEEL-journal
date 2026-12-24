import type { IndexingPartnerView } from "@backend/data/journal-data";

interface IndexingPartnerTileProps {
  partner: IndexingPartnerView;
  /** "home" = glass card with name + note; "footer" = compact tile for the dark footer. */
  variant?: "home" | "footer";
}

/**
 * One indexing partner: its official logo on a white tile, linked (new tab) to
 * the page that verifies the journal's listing. Falls back to a text tile when
 * a partner has no logo, and to a plain (non-link) tile when it has no URL.
 */
export function IndexingPartnerTile({
  partner,
  variant = "home",
}: IndexingPartnerTileProps) {
  const isFooter = variant === "footer";

  const logoBox = (
    <span
      className={`relative z-10 flex w-full items-center justify-center rounded-lg bg-white px-2 ${
        isFooter ? "h-12" : "h-16"
      }`}
    >
      {partner.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={partner.logoUrl}
          alt={`${partner.name} logo`}
          loading="lazy"
          decoding="async"
          className="max-h-full max-w-full object-contain mix-blend-multiply"
        />
      ) : (
        <span className="font-serif font-bold text-navy text-sm text-center">
          {partner.name}
        </span>
      )}
    </span>
  );

  const caption = isFooter ? (
    <span className="relative z-10 block text-[11px] leading-tight text-slate-300 group-hover:text-gold transition-colors text-center">
      {partner.name}
    </span>
  ) : (
    <span className="relative z-10 block text-center">
      <span className="block font-serif font-bold text-navy text-sm truncate">
        {partner.name}
      </span>
      <span className="block text-[11px] text-slate-600 mt-0.5">
        {partner.badgeNote || "Indexed"}
      </span>
    </span>
  );

  const base = isFooter
    ? "group flex flex-col items-center gap-1.5 rounded-xl p-2 border border-white/10 bg-white/5 hover:bg-white/10 transition-colors"
    : "group liquid-glass-card rounded-xl p-3 flex flex-col items-center gap-2 h-full";
  const focus =
    "focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2";

  if (!partner.profileUrl) {
    return (
      <div className={base}>
        {logoBox}
        {caption}
      </div>
    );
  }

  return (
    <a
      href={partner.profileUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${partner.name} - verify the journal's listing (opens in a new tab)`}
      title={`Verify on ${partner.name}`}
      className={`${base} ${focus}`}
    >
      {logoBox}
      {caption}
    </a>
  );
}
