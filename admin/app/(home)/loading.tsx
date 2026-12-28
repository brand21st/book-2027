const Block = ({ className }: { className: string }) => <div className={`animate-pulse rounded-2xl bg-muted ${className}`} />;

export default function Loading() {
  return (
    <div className="grid gap-4" role="status" aria-label="Loading">
      <Block className="h-10 w-48" /><Block className="h-44" />
      <div className="grid gap-4 xl:grid-cols-[1fr_2fr]"><Block className="h-60" /><Block className="h-60" /></div>
      <Block className="h-72" />
    </div>
  );
}
