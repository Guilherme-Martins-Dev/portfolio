import { useLocale, useTranslations } from "next-intl";

import { profile } from "@/content";
import { getHeroContact } from "@/lib/home-data";

/**
 * A mesa da cena 3D como imagem (`scripts/render-poster.mjs`), uma por idioma porque as telas têm
 * texto; a do tema escondido não é baixada.
 */
const deskImages = [
  { theme: "claro", className: "dark:hidden" },
  { theme: "escuro", className: "hidden dark:block" },
];

const secondaryClass =
  "rounded-md border border-border bg-background px-5 py-2.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring";

/**
 * Hero da Home: nome (h1 renderizado no servidor, é o LCP), posicionamento e CTAs.
 * No celular, a mesa é uma imagem abaixo dos botões, que rola com a página: o 3D não é baixado.
 * No computador, um espaço reservado segura a coluna da direita, onde a cena 3D aparece atrás.
 */
export function Hero() {
  const t = useTranslations("Hero");
  const locale = useLocale() as "pt" | "en";
  const contact = getHeroContact();

  return (
    <div className="grid items-center gap-10 md:grid-cols-[1fr_auto]">
      <div className="flex flex-col gap-6">
        <h1 id="hero-titulo" className="font-display text-5xl sm:text-7xl">
          {profile.name}
        </h1>
        {profile.headline && <p className="max-w-xl text-lg text-muted-foreground">{profile.headline[locale]}</p>}
        <div className="flex flex-wrap gap-3">
          <a
            href="#projects"
            className="rounded-md bg-primary px-5 py-2.5 text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            {t("viewProjects")}
          </a>
          {contact?.kind === "contact" && (
            <a href="#contact" className={secondaryClass}>
              {t("contact")}
            </a>
          )}
          {contact?.kind === "github" && (
            <a href={contact.href} target="_blank" rel="noopener noreferrer" className={secondaryClass}>
              {t("github")}
            </a>
          )}
        </div>
      </div>

      <div className="md:hidden">
        {deskImages.map(({ theme, className }) => (
          // eslint-disable-next-line @next/next/no-img-element -- já está no tamanho e no formato finais
          <img key={theme} src={`/scene/mesa-${locale}-${theme}.webp`} alt="" width={800} height={740} loading="lazy" className={`mx-auto h-auto w-full max-w-md ${className}`} />
        ))}
      </div>

      {/* TODO(guilherme): colocar aqui a foto profissional quando a #4 entregar (D13). */}
      <div aria-hidden className="hidden h-72 w-72 md:block lg:w-[33.5rem]" />
    </div>
  );
}
