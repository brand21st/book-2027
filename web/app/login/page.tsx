import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AccountForm from "@/components/AccountForm";
import { getUser } from "@/lib/api";

export const metadata: Metadata = { title: "Log in" };

export default async function Page({ searchParams }: PageProps<"/login">) {
  if (await getUser()) redirect("/bookings");
  const { next } = await searchParams;
  return <div className="wrap stay"><AccountForm mode="login" next={typeof next === "string" ? next : "/bookings"} /></div>;
}
