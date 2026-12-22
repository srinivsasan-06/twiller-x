"use client";

import React from "react";
import { useRouter } from "next/navigation";
import Sidebar from "./Sidebar";
import RightSidebar from "./RightSidebar";
import MobileNav from "./MobileNav";
import { useAuth } from "@/context/AuthContext";
import { Modal } from "../ui/TwUI";
import TweetComposer from "../TweetComposer";
import { Spinner } from "../ui/TwUI";

export default function AppShell({ children, header, right = true, composerOpen, onComposerChange }: {
  children: React.ReactNode;
  header?: React.ReactNode;
  right?: boolean;
  composerOpen?: boolean;
  onComposerChange?: (v: boolean) => void;
}) {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const [internalOpen, setInternalOpen] = React.useState(false);
  const open = composerOpen !== undefined ? composerOpen : internalOpen;
  const setOpen = onComposerChange || setInternalOpen;

  React.useEffect(() => {
    if (!isLoading && !user) router.replace("/login");
  }, [isLoading, user, router]);

  React.useEffect(() => {
    const handler = () => setOpen(true);
    window.addEventListener("twiller:open-composer", handler);
    return () => window.removeEventListener("twiller:open-composer", handler);
  });

  if (isLoading || !user) {
    return <div className="min-h-screen flex items-center justify-center"><Spinner size={36} /></div>;
  }

  return (
    <div className="min-h-screen flex justify-center w-full">
      <div className="w-full max-w-[1400px] flex justify-center">
        <div className="hidden md:block lg:hidden"><Sidebar compact /></div>
        <div className="hidden lg:block"><Sidebar onPost={() => setOpen(true)} /></div>
        <main className="flex-1 min-w-0 w-full max-w-[680px] border-x border-[#2F3336] pb-20 md:pb-0">
          {header && (
            <div className="sticky top-0 z-20 bg-black/85 backdrop-blur border-b border-[#2F3336]">
              {header}
            </div>
          )}
          {children}
        </main>
        {right && <div className="hidden xl:block"><RightSidebar /></div>}
      </div>

      <MobileNav onPost={() => setOpen(true)} />
      <Modal open={open} onClose={() => setOpen(false)} title="Create post" wide>
        <TweetComposer autoFocus onDone={() => setOpen(false)} />
      </Modal>
    </div>
  );
}
