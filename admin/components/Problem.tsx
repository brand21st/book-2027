import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Problem({ message, retry }: { message: string; retry: string }) {
  return (
    <div role="alert" className="grid min-h-80 place-content-center justify-items-center gap-3 rounded-2xl border p-6 text-center">
      <TriangleAlert className="size-8 text-muted-foreground" aria-hidden="true" />
      <p className="max-w-sm">{message}</p>
      <Button asChild variant="outline"><Link href={retry} prefetch={false}>Try again</Link></Button>
    </div>
  );
}
