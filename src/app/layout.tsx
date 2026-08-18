import type { Metadata } from "next";
import { Geist, Noto_Nastaliq_Urdu } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/app-shell";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const notoUrdu = Noto_Nastaliq_Urdu({ variable: "--font-noto-urdu", subsets: ["arabic"] });

export const metadata: Metadata = {
  title: "Awaaz Inbox — WhatsApp Voice Desk",
  description: "Draft, approve, and send natural Urdu voice replies to WhatsApp customers.",
  other: { google: "notranslate" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" translate="no" suppressHydrationWarning>
      <body translate="no" className={`${geist.variable} ${notoUrdu.variable} notranslate antialiased`}><AppShell>{children}</AppShell></body>
    </html>
  );
}
