import { useTranslations } from "next-intl";

import { profile } from "@/content";
import { SOURCE_CODE_URL } from "@/lib/github";
import { getContactLinks } from "@/lib/home-data";
import { PageLinks } from "./nav-links";

const linkClass =
  "rounded-sm text-link underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring";

/**
 * Rodapé com as páginas internas, os contatos do perfil e o código deste site.
 * Só aparece o que estiver preenchido em src/content/profile.ts (D08: campo vazio não aparece).
 */
export function SiteFooter() {
  const t = useTranslations("Layout");
  // TODO(guilherme): preencher e-mail e LinkedIn em src/content/profile.ts para aparecerem aqui.
  const contacts = getContactLinks();

  return (
    <footer className="border-t border-border bg-card text-card-foreground">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 md:flex-row md:justify-between">
        <p className="font-display text-2xl">{profile.name}</p>

        <nav aria-label={t("pages")}>
          <PageLinks className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm" />
        </nav>

        <div className="flex flex-col gap-2 text-sm">
          {contacts.length > 0 && (
            <ul aria-label={t("contacts")} className="flex flex-col gap-2">
              {contacts.map((contact) => (
                <li key={contact.href}>
                  <a
                    href={contact.href}
                    className={linkClass}
                    {...(contact.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  >
                    {contact.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
          <a href={SOURCE_CODE_URL} target="_blank" rel="noopener noreferrer" className={`self-start ${linkClass}`}>
            {t("sourceCode")}
          </a>
        </div>
      </div>
    </footer>
  );
}
