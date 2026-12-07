import "./globals.css";

export const metadata = {
  title: "BriefReady — evidence-backed project scoping",
  description:
    "Paste a client's project request and get a draft brief that separates what was stated from what is vague or missing. Every point is traced back to the client's own words.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-paper text-ink-900 antialiased">{children}</body>
    </html>
  );
}
