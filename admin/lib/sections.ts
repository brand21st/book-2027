import { BedDouble, CalendarDays, ClipboardList, Globe, House, Settings, Star, Users, type LucideIcon } from "lucide-react";

export interface Section { slug: string; label: string; icon: LucideIcon; about: string }
const section = (slug: string, label: string, icon: LucideIcon, about: string): Section => ({ slug, label, icon, about });

export const groups: { label: string; items: Section[] }[] = [
  { label: "Main", items: [
    section("", "Today", House, ""),
    section("bookings", "Bookings", ClipboardList, "Search and filter every booking, open its details and cancel it."),
    section("calendar", "Calendar", CalendarDays, "One row per stay, with booked and blocked nights."),
    section("stays", "Stays", BedDouble, "Add and edit homes, photos and prices, and choose which are live."),
  ] },
  { label: "People", items: [
    section("guests", "Guests", Users, "Contact details, booking history, discounts and loyalty for each guest."),
    section("reviews", "Reviews", Star, "Show or hide what guests have written."),
  ] },
  { label: "Other", items: [
    section("website", "Website", Globe, "Landing rows, tabs, footer and policy pages."),
    section("settings", "Settings", Settings, "Service fee, longest stay and refund rule."),
  ] },
];
export const findSection = (slug: string) => groups.flatMap((g) => g.items).find((s) => s.slug !== "" && s.slug === slug);
export const SITE_URL = process.env.SITE_URL ?? "http://localhost:3100";
