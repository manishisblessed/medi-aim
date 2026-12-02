import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: {
    default: "All India Meditac — Surgical & Medical Equipment Store",
    template: "%s | All India Meditac",
  },
  description:
    "India's trusted source for surgical instruments, medical equipment, hospital supplies, diagnostic devices and healthcare consumables. Retail and wholesale (B2B) supply for hospitals, clinics, pharmacies and distributors.",
  keywords: [
    "surgical instruments",
    "medical equipment",
    "hospital equipment",
    "diagnostic equipment",
    "medical supplies India",
    "wholesale medical supplies",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="font-sans antialiased">
        {children}
        <Toaster
          position="top-center"
          richColors
          closeButton
          toastOptions={{ className: "rounded-xl!" }}
        />
      </body>
    </html>
  );
}
