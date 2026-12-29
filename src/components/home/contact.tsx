import { useTranslations } from "next-intl";

import { HomeSection } from "@/components/layout/home-section";
import { getContactLinks, siteHasDirectContact } from "@/lib/home-data";
import { cn } from "@/lib/utils";
import { MoreLink } from "./more-link";

/**
 * Contato (storyboard §7): só links reais do perfil. O primeiro canal (e-mail, se houver) é o CTA
 * principal; link sem valor cadastrado não aparece. O texto só convida a conversar quando existe um
 * canal direto (e-mail, LinkedIn ou formulário).
 */
export function Contact() {
  const t = useTranslations("Sections");
  const tContact = useTranslations("Contact");
  // TODO(guilherme): preencher e-mail e LinkedIn em src/content/profile.ts para aparecerem aqui.
  const links = getContactLinks();
  const direct = siteHasDirectContact();

  return (
    <HomeSection
      id="contact"
      aria-labelledby="contact-titulo"
      className="mx-auto flex w-full max-w-6xl flex-col justify-center gap-6 px-4 py-16 sm:px-6 md:min-h-[80svh]"
    >
      <h2 id="contact-titulo" className="font-display text-4xl sm:text-5xl">
        {t("contact")}
      </h2>
      <p className="max-w-[40ch] text-lg md:max-lg:max-w-[20rem] text-muted-foreground">{tContact(direct ? "leadDirect" : "lead")}</p>
      {links.length > 0 && (
        <ul aria-label={tContact("channels")} className="flex flex-wrap gap-3">
          {links.map((link, index) => (
            <li key={link.href}>
              <a
                href={link.href}
                className={cn(
                  "inline-flex rounded-md px-5 py-2.5 outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring",
                  index === 0 ? "bg-primary text-primary-foreground" : "border border-border hover:border-ring",
                )}
                {...(link.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      )}
      {/* Com um canal só, a página de contato repetiria este mesmo botão. */}
      {(direct || links.length > 1) && (
        <MoreLink href="/contato">{tContact(direct ? "moreDirect" : "more")}</MoreLink>
      )}
    </HomeSection>
  );
}
