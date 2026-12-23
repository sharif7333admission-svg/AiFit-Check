import type { Metadata, Viewport } from "next";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import { ServiceWorkerRegister } from "./sw-register";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://fittrack-ai.vercel.app";
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "FitTrack AI — Track your food. Understand your body.",
  description: "AI-powered health tracking for Bangladeshi food: calories, weight, activity, water, sleep and habits.",
  applicationName: "FitTrack AI",
  keywords: ["Bangladeshi food", "calorie tracker", "weight management", "nutrition", "fitness", "health"],
  openGraph: {
    title: "FitTrack AI", type: "website", url: siteUrl, siteName: "FitTrack AI",
    description: "Track your food. Understand your body. Improve your habits. Build a healthier life.",
  },
  twitter: {
    card: "summary",
    title: "FitTrack AI",
    description: "AI-powered health tracking built around Bangladeshi cuisine.",
  },
  appleWebApp: { capable: true, title: "FitTrack AI", statusBarStyle: "default" },
};
export const viewport: Viewport = { themeColor: "#15803d", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <StoreProvider>{children}</StoreProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
