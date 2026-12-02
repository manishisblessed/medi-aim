import {
  Scissors,
  HeartPulse,
  Building2,
  Microscope,
  Syringe,
  Package,
  Cpu,
  Pill,
  Boxes,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  scissors: Scissors,
  "heart-pulse": HeartPulse,
  building: Building2,
  microscope: Microscope,
  syringe: Syringe,
  package: Package,
  cpu: Cpu,
  pill: Pill,
  boxes: Boxes,
  stethoscope: Stethoscope,
};

export function CategoryIcon({
  name,
  className,
}: {
  name?: string | null;
  className?: string;
}) {
  const Icon = (name && ICONS[name]) || Stethoscope;
  return <Icon className={className} />;
}
