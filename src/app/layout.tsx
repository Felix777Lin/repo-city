import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Repo City - 3D GitHub City",
  description: "Your GitHub profile as a 3D pixel art building",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
