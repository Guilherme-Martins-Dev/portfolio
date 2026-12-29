import type { Technology } from "@/lib/schemas";
import { cn } from "@/lib/utils";

type Props = {
  items: Pick<Technology, "name" | "logo">[];
  label?: string;
  /** Acima deste número, o resto vira "+N". */
  max?: number;
  className?: string;
};

/**
 * Tecnologias em etiquetas: o logo, quando há, e sempre o nome. O logo é uma máscara na cor do texto, para
 * valer nos dois temas, e é decorativo. Lista vazia não renderiza nada (D08).
 */
export function TechList({ items, label, max = Infinity, className }: Props) {
  if (items.length === 0) return null;
  const hidden = items.length - max;
  return (
    <ul aria-label={label} className={cn("flex flex-wrap gap-2 font-mono text-xs", className)}>
      {items.slice(0, max).map(({ name, logo }) => (
        <li key={name} className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-1">
          {logo && (
            <span
              aria-hidden="true"
              data-tech-logo
              className="size-4 shrink-0 bg-current"
              style={{ mask: `url(${logo}) center / contain no-repeat` }}
            />
          )}
          {name}
        </li>
      ))}
      {hidden > 0 && <li className="px-1 py-1 text-muted-foreground">+{hidden}</li>}
    </ul>
  );
}
