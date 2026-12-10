import { cn } from "@/lib/utils";

export const Logo = ({ className }: { className?: string }) => {
  return (
    <div className={cn("text-balance text-2xl font-bold tracking-tight md:text-3xl", className)}>
      <span>ProjectHub</span>
    </div>
  );
};
