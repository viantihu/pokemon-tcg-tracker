import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { deploymentLabel, rootTitle } from "@/lib/deployment";
import { feedbackRepo } from "@/lib/feedback";
import { DeploymentBanner } from "./_components/DeploymentBanner";
import { FeedbackWidget } from "./_components/FeedbackWidget";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Which deployment this is (UIL-129): a banner and a tab-title prefix everywhere but Production.
const deployment = deploymentLabel(process.env.VERCEL_ENV);

// Where in-app feedback goes (UIL-110): that environment's own private feedback repository, or off.
const feedback = feedbackRepo(process.env.NEXT_PUBLIC_FEEDBACK_REPO);

export const metadata: Metadata = {
  title: rootTitle(deployment, "Binder Ops · Pokémon TCG Binder"),
  description: "Routes each card to a binder and half, and tracks evolution line state.",
  applicationName: "TCG Binder",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "TCG Binder",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
};

// themeColor must live on `viewport`, not `metadata` (Next 16 — see
// node_modules/next/dist/docs .../generate-viewport.md). Olive matches --olive.
export const viewport: Viewport = {
  themeColor: "#6d7b3c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <DeploymentBanner label={deployment} />
        {children}
        <FeedbackWidget repo={feedback} />
      </body>
    </html>
  );
}
