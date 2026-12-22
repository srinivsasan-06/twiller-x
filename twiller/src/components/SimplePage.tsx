"use client";

import React from "react";
import AppShell from "./layout/AppShell";

export default function SimplePage({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <AppShell
      header={<div className="h-[53px] flex items-center px-4"><h1 className="text-xl font-bold">{title}</h1></div>}
    >
      <div className="p-4 text-[#71767B] text-sm">{children || "Nothing here yet."}</div>
    </AppShell>
  );
}
