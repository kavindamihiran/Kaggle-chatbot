import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kaggle AI Chat | Open models on a free GPU",
  description:
    "Chat with open models such as Qwen, Gemma and gpt-oss, running on your own free Kaggle GPU.",
  keywords: ["AI", "chatbot", "open models", "Kaggle", "coding assistant", "LLM"],
  openGraph: {
    title: "Kaggle AI Chat",
    description: "Open models running on your own free Kaggle GPU",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
