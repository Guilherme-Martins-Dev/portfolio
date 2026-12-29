import { useLocale, useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { getVisibleCaseStudies } from "@/lib/case-studies";
import { getProjectTechnologies } from "@/lib/home-data";
import { resolveCaseStudy } from "@/lib/projects-catalog";
import type { Project } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { StatusBadge } from "./status-badge";

const interactiveClass =
  "transition-[transform,border-color,box-shadow] duration-300 ease-out transform-3d hover:border-ring focus-within:border-ring motion-safe:hover:-rotate-y-4 motion-safe:hover:rotate-x-3 motion-safe:hover:shadow-[0_24px_48px_-24px_var(--glow)] motion-safe:focus-within:-rotate-y-4 motion-safe:focus-within:rotate-x-3 motion-safe:focus-within:shadow-[0_24px_48px_-24px_var(--glow)]";

const linkClass =
  "rounded-sm text-link underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring";

/**
 * Card de projeto da Home (storyboard §4). A profundidade em CSS 3D (inclinação + camadas em
 * `translateZ`) só existe com `motion-safe`, em dispositivos com hover; com movimento reduzido o
 * hover/foco muda só a borda. Card sem nenhum link não reage ao hover: não há para onde ir. A stack
 * e os links ficam sempre no HTML, nunca só no hover.
 * No mergulho em Projetos (variante `dive`), o card em foco (`data-focused`, escrito pela rolagem)
 * ganha uma borda discreta (e brilho, só se tiver link); os outros, um fundo mais leve. `data-slug` e `data-screen-*` são o que a
 * tela do monitor lê para espelhar o card.
 * `headingLevel`: h4 na Home (dentro de "Projetos" > grupo), h2 na página /projetos.
 */
export function ProjectCard({ project, headingLevel = 4 }: { project: Project; headingLevel?: 2 | 3 | 4 }) {
  const t = useTranslations("Projects");
  const locale = useLocale() as "pt" | "en";
  const stack = getProjectTechnologies(project.technologies);
  // Com fallback: se só existir o estudo no outro idioma, o link aparece e a página avisa o leitor.
  const caseStudy = resolveCaseStudy(project.slug, locale, getVisibleCaseStudies());
  const Heading = `h${headingLevel}` as const;
  const titleId = `projeto-${project.slug}-titulo`;

  const external = [
    !project.confidential && project.links.repository && { kind: "repository", label: t("repository"), href: project.links.repository },
    project.links.demo && { kind: "demo", label: t("demo"), href: project.links.demo },
  ].filter((link) => !!link);

  const interactive = !!caseStudy || external.length > 0;

  return (
    <li className="perspective-distant">
      <article
        aria-labelledby={titleId}
        data-project-card
        data-slug={project.slug}
        className={cn(
          "group/card flex h-full flex-col gap-4 rounded-xl border border-border bg-card p-6 text-card-foreground",
          "dive:h-auto dive:not-data-focused:bg-card/60 data-focused:border-ring/60",
          interactive && [interactiveClass, "data-focused:border-ring data-focused:shadow-[0_0_32px_-12px_var(--glow)]"],
        )}
      >
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-2",
            interactive &&
              "transition-transform duration-300 motion-safe:group-hover/card:translate-z-6 motion-safe:group-focus-within/card:translate-z-6",
          )}
        >
          <Heading id={titleId} className="font-display text-2xl">
            {project.title}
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

        {stack.length > 0 && (
          <ul aria-label={t("stack")} className="flex flex-wrap gap-2">
            {stack.map((name) => (
              <li key={name} className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs">
                {name}
              </li>
            ))}
          </ul>
        )}

        {interactive && (
          <ul className="mt-auto flex flex-wrap gap-x-4 gap-y-2 pt-2 text-sm">
            {caseStudy && (
              <li>
                <Link href={{ pathname: "/projetos/[slug]", params: { slug: project.slug } }} className={linkClass} data-screen-link="caseStudy">
                  <span data-screen-label>{t("caseStudy")}</span>
                  <span className="sr-only">: {project.title}</span>
                </Link>
              </li>
            )}
            {external.map((link) => (
              <li key={link.href}>
                <a href={link.href} target="_blank" rel="noopener noreferrer" className={linkClass} data-screen-link={link.kind}>
                  <span data-screen-label>{link.label}</span>
                  <span className="sr-only">: {project.title}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </article>
    </li>
  );
}
