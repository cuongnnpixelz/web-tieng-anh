import type { Metadata } from "next";
import { WorkspaceFrame } from "@/components/site-navigation";
import "./globals.css";
import "./workspace.css";
import "./learner.css";
import "@/features/dictionary/dictionary.css";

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
    <html lang="vi">
      <body>
        <WorkspaceFrame>{children}</WorkspaceFrame>
      </body>
    </html>
  );
}
