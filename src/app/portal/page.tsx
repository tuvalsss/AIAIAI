import type { Metadata } from "next";
import PortalApp from "./PortalApp";

export const metadata: Metadata = {
  title: "אזור לקוחות",
  description: "כניסה לאזור הלקוחות של 3AI: פרויקטים, תשלומים ודרישות תשלום.",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function PortalPage() {
  return <PortalApp />;
}
