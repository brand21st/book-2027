import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { findSection } from "@/lib/sections";

type Props = { params: Promise<{ section: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: findSection((await params).section)?.label };
}

export default async function SectionPage({ params }: Props) {
  const section = findSection((await params).section);
  if (!section) notFound();
  const Icon = section.icon;
  return (
    <>
      <h1 className="py-2 font-heading text-3xl">{section.label}</h1>
      <div className="mt-3 grid min-h-80 place-content-center justify-items-center gap-3 rounded-2xl border p-6 text-center">
        <Icon className="size-8 text-muted-foreground" aria-hidden="true" />
        <p className="font-semibold">This page isn't built yet</p>
        <p className="max-w-sm text-sm text-muted-foreground">{section.about}</p>
        <Button asChild variant="outline" className="mt-2"><Link href="/">Back to Today</Link></Button>
      </div>
    </>
  );
}
