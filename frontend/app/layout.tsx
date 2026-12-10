import type { Metadata } from "next";
import { Archivo_Black, Cairo, Inter } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/AppContext";
import { AppShell } from "@/components/AppShell";

const archivoBlack = Archivo_Black({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-display",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "600", "800"],
  variable: "--font-inter",
});

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-cairo",
});

export const metadata: Metadata = {
  title: "AB9ARINO (عبقرينو) — AI Educational Assistant for Primary Teachers",
  description:
    "عبقرينو، رفيقك الذكي في عالم التعليم. Upload documents, ask grounded RAG questions, and export classroom-ready DOCX & PDF lessons.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${archivoBlack.variable} ${inter.variable} ${cairo.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#ffc900] text-[#0f0d0a]">
        <AppProvider>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}
