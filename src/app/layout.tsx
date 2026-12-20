import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import { WorkspaceFrame } from "@/components/site-navigation";
import "./globals.css";
import "./workspace.css";
import "./learner.css";
import "@/features/dictionary/dictionary.css";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-be-vietnam-pro",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "TOEIC Practice · Reading",
    template: "%s · TOEIC Practice",
  },
  description: "Nền tảng luyện TOEIC Reading Part 5–7.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={beVietnamPro.variable}>
      <body>
        <WorkspaceFrame>{children}</WorkspaceFrame>
      </body>
    </html>
  );
}
