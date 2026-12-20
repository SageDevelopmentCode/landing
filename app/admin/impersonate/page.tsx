import { Eye } from "lucide-react";
import GardenIsland from "@/app/_garden/GardenIsland";

export default function ImpersonatePage() {
  return (
    <GardenIsland className="flex h-full min-h-[60vh] items-center justify-center bg-[var(--sf-cream)] px-6">
      <div className="flex max-w-xs flex-col items-center gap-4 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--sf-mint)]">
          <Eye className="h-7 w-7 text-[var(--sf-sage-deep)]" aria-hidden="true" />
        </span>
        <p className="text-[15px] font-semibold text-[var(--sf-soft)]">
          Select a parent from the list to preview their dashboard
        </p>
      </div>
    </GardenIsland>
  );
}
