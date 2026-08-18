"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  { href: "/chats", label: "Chats", icon: "◫" },
  { href: "/settings", label: "Settings", icon: "⚙" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="min-h-screen bg-[#eef1ec] text-[#17231e] lg:grid lg:grid-cols-[230px_1fr]">
      <aside className="hidden border-r border-[#153c30]/10 bg-[#103c30] p-5 text-white lg:flex lg:flex-col">
        <Link href="/chats" className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-xl bg-[#f2cf69] font-bold text-[#174838]">◖◗</span><span><span className="block font-serif text-xl font-semibold">Awaaz</span><span className="text-[9px] font-bold uppercase tracking-[.2em] text-white/55">Voice desk</span></span></Link>
        <nav className="mt-10 space-y-2">{navigation.map((item) => { const active = pathname.startsWith(item.href); return <Link key={item.href} href={item.href} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-bold transition ${active ? "bg-white text-[#174838]" : "text-white/70 hover:bg-white/10 hover:text-white"}`}><span className="grid size-7 place-items-center text-lg">{item.icon}</span>{item.label}</Link>; })}</nav>
      </aside>
      <div className="min-w-0 pb-18 lg:pb-0">{children}</div>
      <nav className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-2 border-t border-[#153c30]/10 bg-white/95 px-3 py-2 backdrop-blur lg:hidden">{navigation.map((item) => { const active = pathname.startsWith(item.href); return <Link key={item.href} href={item.href} className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[10px] font-bold ${active ? "text-[#174838]" : "text-[#839088]"}`}><span className={`grid size-7 place-items-center rounded-lg text-base ${active ? "bg-[#e4eee8]" : ""}`}>{item.icon}</span>{item.label}</Link>; })}</nav>
    </div>
  );
}
