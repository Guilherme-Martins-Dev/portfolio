import type { ComponentProps } from "react";

import { Link } from "@/i18n/navigation";

/** Link do fim de cada seção da Home para a página interna correspondente. */
export function MoreLink(props: Omit<ComponentProps<typeof Link>, "className">) {
  return (
    <Link
      {...props}
      data-section-more
      className="self-start rounded-sm text-link underline underline-offset-4 outline-none hover:no-underline focus-visible:ring-[3px] focus-visible:ring-ring"
    />
  );
}
