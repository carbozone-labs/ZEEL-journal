interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
}: SectionHeadingProps) {
  return (
    <div className="mb-8">
      {eyebrow && (
        <span className="inline-block text-xs font-bold uppercase tracking-wider text-gold-600 mb-1.5">
          {eyebrow}
        </span>
      )}
      <h2 className="text-xl sm:text-2xl font-serif font-bold text-navy leading-snug">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-3xl leading-relaxed">
          {subtitle}
        </p>
      )}
    </div>
  );
}
