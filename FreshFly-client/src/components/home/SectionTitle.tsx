export function SectionTitle({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return (
    <div className="max-w-2xl">
      <p className="font-label text-sm font-bold tracking-widest text-brand uppercase">{eyebrow}</p>
      <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg mt-2 font-bold tracking-tight text-deep-forest-green">{title}</h2>
      {description && <p className="mt-3 text-muted">{description}</p>}
    </div>
  );
}
