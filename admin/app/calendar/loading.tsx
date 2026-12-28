const Block = ({ className }: { className: string }) => <div className={`animate-pulse rounded-2xl bg-muted ${className}`} />;

export default function Loading() {
  return <div className="grid gap-4" role="status" aria-label="Loading"><Block className="h-10 w-48" /><Block className="h-9 max-w-2xl" /><Block className="h-[36rem]" /></div>;
}
