import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AccountForm from "@/components/AccountForm";
import { getUser } from "@/lib/api";

export const metadata: Metadata = { title: "Create account" };

export default async function Page({ searchParams }: PageProps<"/signup">) {
  if (await getUser()) redirect("/bookings");
  const { next } = await searchParams;
  return <div className="wrap stay"><AccountForm mode="signup" next={typeof next === "string" ? next : "/bookings"} /></div>;
}
