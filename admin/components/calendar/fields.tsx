import { cn } from "@/lib/utils";

export const box = "h-11 w-full min-w-0 rounded-lg border border-input bg-transparent px-3 text-base outline-none sm:text-sm focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60 dark:bg-input/30";
export const Field = ({ label, children }: { label: string; children: React.ReactNode }) => <label className="grid min-w-0 gap-1.5 text-sm font-medium">{label}{children}</label>;
export const Alert = ({ children }: { children: React.ReactNode }) => <div role="alert" className="grid gap-2 rounded-xl border border-[#e9b8b2] bg-[#fdf0ee] p-3 text-sm text-[#7d2118] dark:border-[#6b3029] dark:bg-[#351c19] dark:text-[#f6bdb5]">{children}</div>;

/** Buttons where the chosen ones stay pressed. */
export function Choices<T extends string>({ label, options, chosen, onChoose, disabled }: { label: string; options: [T, string][]; chosen: (value: T) => boolean; onChoose: (value: T) => void; disabled?: boolean }) {
  return (
    <div role="group" aria-label={label} className="grid gap-1.5">
      <p className="text-sm font-medium" aria-hidden="true">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map(([value, text]) => (
          <button key={value} type="button" disabled={disabled} aria-pressed={chosen(value)} onClick={() => onChoose(value)}
            className={cn("h-11 rounded-full px-4 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60 sm:h-9", chosen(value) ? "bg-primary text-primary-foreground" : "bg-muted enabled:hover:bg-accent")}>{text}</button>
        ))}
      </div>
    </div>
  );
}
