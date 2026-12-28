const Block = ({ className }: { className: string }) => <div className={`animate-pulse rounded-2xl bg-muted ${className}`} />;

export default function Loading() {
  return (
    <div className="grid gap-4" role="status" aria-label="Loading">
      <Block className="h-10 w-48" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{[0, 1, 2, 3].map((n) => <Block key={n} className="h-36" />)}</div>
      <Block className="h-80" /><Block className="h-[36rem]" />
    </div>
  );
}
