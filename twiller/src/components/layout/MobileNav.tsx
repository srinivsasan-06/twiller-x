"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Search, Bell, Mail, Bookmark, Feather } from "lucide-react";

export default function MobileNav({ onPost }: { onPost: () => void }) {
  const pathname = usePathname();
  const items = [
    { href: "/home", icon: Home, label: "Home" },
    { href: "/explore", icon: Search, label: "Explore" },
    { href: "/notifications", icon: Bell, label: "Notifications" },
    { href: "/messages", icon: Mail, label: "Messages" },
    { href: "/bookmarks", icon: Bookmark, label: "Bookmarks" },
  ];
  return (
    <>
      <div className="xl:hidden fixed bottom-0 left-0 right-0 z-30 md:hidden bg-black/95 backdrop-blur border-t border-[#2F3336] flex items-center justify-around h-[56px]">
        {items.map((it) => (
          <Link key={it.href} href={it.href} aria-label={it.label} className="p-3">
            <it.icon className={`h-6 w-6 ${pathname === it.href ? "text-[#1D9BF0]" : "text-[#E7E9EA]"}`} />
          </Link>
        ))}
      </div>
      <button
        onClick={onPost}
        aria-label="Post"
        className="md:hidden fixed right-4 bottom-[72px] z-30 h-14 w-14 rounded-full bg-[#1D9BF0] text-white shadow-lg flex items-center justify-center"
      >
        <Feather className="h-6 w-6" />
      </button>
    </>
  );
}
