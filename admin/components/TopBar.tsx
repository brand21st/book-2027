"use client";
import { Menu } from "lucide-react";
import { useState } from "react";
import Sidebar from "@/components/Sidebar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

/** The menu button on phones and small tablets, where the sidebar is tucked away. */
export default function TopBar({ dark }: { dark: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-2 lg:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild><Button variant="outline" className="h-11 px-4"><Menu aria-hidden="true" />Menu</Button></SheetTrigger>
        <SheetContent side="left" className="w-72 bg-sidebar" aria-describedby={undefined}>
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <Sidebar dark={dark} onPick={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
