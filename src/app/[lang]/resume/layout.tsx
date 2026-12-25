import type { Metadata } from "next";
import type { PropsWithChildren } from "react";

export const metadata: Metadata = {
  title: "个人介绍 · AI 前景与未来",
  description: "Marvin 的个人介绍，以及对 AI 发展前景与未来演进的认知和思考。",
  robots: { index: false, follow: false, noarchive: true },
};

export default function ResumeLayout({ children }: PropsWithChildren) {
  return children;
}
