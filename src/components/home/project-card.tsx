import { useLocale, useTranslations } from "next-intl";

import { ProjectTitleTransition, SHEET_TRANSITION } from "@/components/shared/project-title-transition";
import { TechList } from "@/components/shared/tech-list";
import { Link } from "@/i18n/navigation";
import { getTechnologies } from "@/lib/home-data";
import { projectTechIds } from "@/lib/home-sections";
import { projectLinks } from "@/lib/projects-catalog";
import type { Project } from "@/lib/schemas";
import { StatusBadge } from "./status-badge";

/** No card cabem estas; a ficha mostra todas. */
const MAX_TECHNOLOGIES = 5;

/**
 * Card de projeto. O card inteiro abre a ficha: o link fica no título e a área dele cobre o `article`
 * (`after:inset-0`), então há um foco só; os links externos ficam por cima. Nada dentro do card pode ter
 * `transform`, que encolheria essa área. A inclinação só existe com `motion-safe`; com movimento
 * reduzido o hover/foco muda só a borda. A stack e os links ficam sempre no HTML, nunca só no hover.
 * No mergulho em Projetos (variante `dive`), o card em foco (`data-focused`, escrito pela rolagem)
 * ganha borda e brilho; os outros, um fundo mais leve. `data-slug` e `data-screen-*` são o que a tela do
 * monitor lê para espelhar o card.
 * `headingLevel`: h4 na Home (dentro de "Projetos" > grupo), h2 na página /projetos.
 */
export function ProjectCard({ project, headingLevel = 4 }: { project: Project; headingLevel?: 2 | 3 | 4 }) {
  const t = useTranslations("Projects");
  const locale = useLocale() as "pt" | "en";
  const Heading = `h${headingLevel}` as const;
  const titleId = `projeto-${project.slug}-titulo`;

  return (
    <li className="perspective-distant">
      <article
        aria-labelledby={titleId}
        data-project-card
        data-slug={project.slug}
        className="group/card relative flex h-full flex-col gap-4 rounded-xl border border-border bg-card p-6 text-card-foreground transition-[transform,border-color,box-shadow] duration-300 ease-out hover:border-ring focus-within:border-ring has-[[data-sheet-link]:focus-visible]:ring-[3px] has-[[data-sheet-link]:focus-visible]:ring-ring motion-safe:hover:-rotate-y-4 motion-safe:hover:rotate-x-3 motion-safe:hover:shadow-[0_24px_48px_-24px_var(--glow)] motion-safe:focus-within:-rotate-y-4 motion-safe:focus-within:rotate-x-3 motion-safe:focus-within:shadow-[0_24px_48px_-24px_var(--glow)] data-focused:border-ring data-focused:shadow-[0_0_32px_-12px_var(--glow)] dive:not-data-focused:bg-card/60"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Heading id={titleId} className="font-display text-2xl">
            <Link
              href={{ pathname: "/projetos/[slug]", params: { slug: project.slug } }}
              transitionTypes={SHEET_TRANSITION}
              className="outline-none after:absolute after:inset-0 after:rounded-xl"
              data-sheet-link
              data-screen-link="details"
              data-screen-label={t("details")}
            >
              <ProjectTitleTransition slug={project.slug}>{project.title}</ProjectTitleTransition>
            </Link>
          </Heading>
          <StatusBadge status={project.status} />
        </div>

        <p className="text-muted-foreground">{project.summary[locale]}</p>

        {project.flow && (
          <ol aria-label={t("flow")} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            {project.flow.map((step, index) => (
              <li key={step.pt} className="flex items-center gap-2">
                {index > 0 && <span aria-hidden="true" className="text-link">→</span>}
                {step[locale]}
              </li>
            ))}
          </ol>
        )}

        {project.confidential && <p className="font-mono text-xs text-muted-foreground">{t("confidential")}</p>}

        <TechList items={getTechnologies(projectTechIds(project))} label={t("stack")} max={MAX_TECHNOLOGIES} />

        <div className="-mb-3 mt-auto flex flex-wrap items-center gap-x-5 text-sm">
          {/* Só para os olhos: quem usa leitor de tela já tem o link no título. */}
          <span aria-hidden="true" className="inline-flex min-h-11 items-center text-link underline-offset-4 group-hover/card:underline">
            {t("details")}
          </span>
          {projectLinks(project).map(({ kind, href }) => (
            <a
              key={kind}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="relative z-10 inline-flex min-h-11 items-center rounded-sm text-link underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
              data-screen-link={kind}
              data-screen-label={t(kind === "repository" ? "repositoryShort" : kind)}
            >
              {t(kind)}
              <span className="sr-only">: {project.title}</span>
            </a>
          ))}
        </div>
      </article>
    </li>
  );
}
