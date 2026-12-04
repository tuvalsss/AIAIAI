import {
  BarChart3,
  Brain,
  Building2,
  Database,
  Gamepad2,
  Globe,
  MessageSquare,
  PhoneCall,
  Scale,
  Server,
  ShoppingBag,
  Smartphone,
  Stethoscope,
  UtensilsCrossed,
  Workflow,
  Wrench,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  BarChart3,
  Brain,
  Building2,
  Database,
  Gamepad2,
  Globe,
  MessageSquare,
  PhoneCall,
  Scale,
  Server,
  ShoppingBag,
  Smartphone,
  Stethoscope,
  UtensilsCrossed,
  Workflow,
  Wrench,
};

export default function Icon({ name, className }: { name: string; className?: string }) {
  const C = ICONS[name] || Sparkles;
  return <C className={className} aria-hidden />;
}
