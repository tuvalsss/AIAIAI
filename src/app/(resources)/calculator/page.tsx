import type { Metadata } from "next";
import PageHero from "@/components/pages/PageHero";
import SavingsCalculator from "./SavingsCalculator";

export const metadata: Metadata = {
  title: "מחשבון חיסכון: כמה שעות וכסף אוטומציה ו-AI יחסכו לעסק שלך",
  description:
    "מחשבון חינמי: הכנס כמה פניות מגיעות ביום, כמה זמן הולך על עבודה ידנית וכמה שיחות מתפספסות, וקבל הערכה של השעות, הכסף וההכנסות הנוספות בחודש.",
  alternates: { canonical: "/calculator" },
  openGraph: { url: "/calculator", title: "מחשבון חיסכון | 3AI", type: "website" },
};

export default function CalculatorPage() {
  return (
    <div dir="rtl" className="min-h-screen bg-[#030712]">
      <PageHero
        crumbs={[
          { href: "/", label: "בית" },
          { href: "/calculator", label: "מחשבון חיסכון" },
        ]}
        title="כמה העסק שלך יכול לחסוך?"
        lead="שתי דקות, בלי הרשמה. הזז את המספרים לפי העסק שלך וראה הערכה של שעות, כסף והכנסות שהיום הולכות לאיבוד."
      />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <SavingsCalculator />
      </div>
    </div>
  );
}
