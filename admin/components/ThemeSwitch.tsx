"use client";
import { Moon } from "lucide-react";
import { useState } from "react";
import { Switch } from "@/components/ui/switch";

export default function ThemeSwitch({ dark }: { dark: boolean }) {
  // The phone menu mounts after the page, so it asks the page rather than trusting what the server saw.
  const [on, setOn] = useState(() => typeof document === "undefined" ? dark : document.documentElement.classList.contains("dark"));
  function change(next: boolean) {
    setOn(next);
    document.documentElement.classList.toggle("dark", next);
    document.cookie = `theme=${next ? "dark" : "light"}; path=/; max-age=31536000; samesite=lax`;
  }
  return (
    <label className="mt-0.5 flex h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium hover:bg-accent lg:h-9">
      <Moon className="size-4 text-muted-foreground" aria-hidden="true" />Dark mode
      <Switch className="ml-auto" checked={on} onCheckedChange={change} />
    </label>
  );
}
