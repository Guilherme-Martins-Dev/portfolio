import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { StatusBadge } from "@/components/home/status-badge";
import { MDXContent } from "@/components/mdx/mdx-content";
import { DateRange } from "@/components/shared/date-range";
import { ProjectTitleTransition, SHEET_TRANSITION } from "@/components/shared/project-title-transition";
import { TechList } from "@/components/shared/tech-list";
import { Button } from "@/components/ui/button";
import { profile, projects } from "@/content";
import { Link } from "@/i18n/navigation";
import { htmlLang, routing } from "@/i18n/routing";
import { getVisibleCaseStudies } from "@/lib/case-studies";
import { getTechnologies } from "@/lib/home-data";
import { formatPartialDate, projectTechIds } from "@/lib/home-sections";
import { localizedMetadata } from "@/lib/page-metadata";
import { NOT_FOUND_SLUG, projectLinks, projectPage } from "@/lib/projects-catalog";
import { creativeWorkJsonLd, jsonLdScript, localizedUrl } from "@/lib/seo";

const linkClass =
  "inline-flex min-h-11 items-center rounded-sm text-link underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring";

/**
 * Todos os slugs de projects.ts em todos os idiomas (o [locale] vem do layout). NOT_FOUND_SLUG vira um
 * 404 estático: o proxy reescreve para ele os slugs desconhecidos, que de outro modo seriam
 * renderizados sob demanda com HTTP 200 (dynamicParams não existe com cacheComponents).
 */
export function generateStaticParams() {
  return [...projects.map((project) => ({ slug: project.slug })), { slug: NOT_FOUND_SLUG }];
}

// A página lê `params` fora de <Suspense> de propósito: o 404 precisa sair antes do streaming.
// Todos os slugs conhecidos são pré-renderizados, então a navegação continua imediata na prática.
export const instant = false;

async function load(params: PageProps<"/[locale]/projetos/[slug]">["params"]) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return undefined;
  const data = projectPage(slug, locale, { projects, studies: getVisibleCaseStudies() });
  if (!data) return undefined;
  // O texto do MDX só vale no idioma dele; no fallback, título e resumo saem de projects.ts.
  const study = data.resolved?.fallback ? undefined : data.resolved?.study;
  const { project } = data;
  return { ...data, locale, title: study?.title ?? project.title, summary: study?.summary ?? project.summary[locale] };
}

export async function generateMetadata({ params }: PageProps<"/[locale]/projetos/[slug]">): Promise<Metadata> {
  const data = await load(params);
  if (!data) return {};
  const tMeta = await getTranslations("Metadata");
  return localizedMetadata("/projetos/[slug]", {
    title: `${data.title} · ${tMeta("title")}`,
    description: data.summary,
    slug: data.project.slug,
    type: "article",
  });
}

/** Ficha do projeto: o que está em projects.ts e, se publicado, o estudo de caso. Campo vazio não aparece (D08). */
export default async function ProjectPage({ params }: PageProps<"/[locale]/projetos/[slug]">) {
  const data = await load(params);
  if (!data) notFound();

  const { project, resolved, previous, next, locale, title, summary } = data;
  const t = await getTranslations("CaseStudy");
  const tProjects = await getTranslations("Projects");
  const stack = getTechnologies(projectTechIds(project));
  const links = projectLinks(project);
  const study = resolved?.study;
  // Com fallback, o texto do MDX está no outro idioma: o `lang` vai no bloco para leitores de tela.
  const contentLang = resolved?.fallback ? htmlLang[resolved.study.locale] : undefined;
  // Dados estruturados CreativeWork (#24).
  const creativeWork = creativeWorkJsonLd(
    {
      name: title,
      description: summary,
      url: localizedUrl("/projetos/[slug]", locale, { slug: project.slug }),
      inLanguage: htmlLang[study?.locale ?? locale],
      dateModified: study?.updatedAt?.slice(0, 10),
      keywords: stack.map(({ name }) => name),
      codeRepository: links.find(({ kind }) => kind === "repository")?.href,
      demo: project.links.demo,
    },
    profile.name,
  );

  const code = project.confidential
    ? tProjects("confidential")
    : links.some(({ kind }) => kind === "repository")
      ? t("codePublic")
      : undefined;

  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-4 py-12 sm:px-6 sm:py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(creativeWork) }} />
      <nav aria-label={t("breadcrumb")}>
        <Link href="/projetos" transitionTypes={SHEET_TRANSITION} className={linkClass}>
          ← {t("back")}
        </Link>
      </nav>

      <header className="flex flex-col items-start gap-5">
        <StatusBadge status={project.status} />
        <h1 className="font-display text-5xl sm:text-6xl">
          <ProjectTitleTransition slug={project.slug}>{title}</ProjectTitleTransition>
        </h1>
        <p className="text-lg text-muted-foreground">{summary}</p>
        {links.length > 0 && (
          <ul className="flex flex-wrap gap-3">
            {links.map(({ kind, href }, index) => (
              <li key={kind}>
                <Button asChild size="lg" variant={index === 0 ? "default" : "outline"} className="h-11">
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    {tProjects(kind)}
                  </a>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </header>

      {project.media && (
        <section aria-labelledby="ficha-demo" className="flex flex-col gap-4">
          <h2 id="ficha-demo" className="font-display text-3xl">
            {t("showcase")}
          </h2>
          {/* eslint-disable-next-line @next/next/no-img-element -- arquivo local já em webp no tamanho de exibição */}
          <img src={project.media.image} alt={project.media.alt[locale]} loading="lazy" className="w-full rounded-lg border border-border" />
          {project.media.video && (
            <video controls muted loop playsInline preload="none" poster={project.media.poster} aria-label={t("video")} className="mx-auto w-full max-w-md rounded-lg border border-border">
              <source src={project.media.video} type="video/webm" />
            </video>
          )}
        </section>
      )}

      {project.flow && (
        <section aria-labelledby="ficha-fluxo" className="flex flex-col gap-4">
          <h2 id="ficha-fluxo" className="font-display text-3xl">
            {t("flow")}
          </h2>
          <ol className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {project.flow.map((step, index) => (
              <li key={step.pt} className="flex flex-col items-center gap-3 sm:flex-1 sm:flex-row">
                {index > 0 && (
                  <span aria-hidden="true" className="rotate-90 text-link sm:rotate-0">
                    →
                  </span>
                )}
                <span className="w-full rounded-lg border border-border bg-card px-4 py-3 text-center text-card-foreground">{step[locale]}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <dl className="grid gap-x-8 text-sm sm:grid-cols-[auto_1fr]">
        {study?.role && (
          <Spec term={t("role")}>
            <span lang={contentLang}>{study.role}</span>
          </Spec>
        )}
        {stack.length > 0 && (
          <Spec term={tProjects("stack")}>
            <TechList items={stack} />
          </Spec>
        )}
        {project.teamSize && <Spec term={t("team")}>{t("teamSize", { count: project.teamSize })}</Spec>}
        {(project.start || project.end) && (
          <Spec term={t("period")}>
            <DateRange start={project.start} end={project.end} locale={locale} ongoingLabel={t("ongoing")} />
          </Spec>
        )}
        {code && <Spec term={t("code")}>{code}</Spec>}
        {study?.updatedAt && (
          <Spec term={t("updatedAt")}>
            <time dateTime={study.updatedAt.slice(0, 10)}>{formatPartialDate(study.updatedAt.slice(0, 10), locale)}</time>
          </Spec>
        )}
      </dl>

      {resolved?.fallback && (
        <aside role="note" data-case-study-fallback className="rounded-lg border-l-4 border-l-primary bg-card px-4 py-3 text-card-foreground">
          {t("fallback", { language: t(`language.${resolved.study.locale}`) })}
        </aside>
      )}

      {study && (
        <div lang={contentLang} className="case-study-body">
          <MDXContent code={study.body} />
        </div>
      )}

      <nav aria-label={t("siblings")} className="flex flex-wrap justify-between gap-x-6 gap-y-2 border-t border-border pt-6">
        {previous && <Sibling project={previous} label={t("previous")} />}
        {next && <Sibling project={next} label={t("next")} className="ml-auto text-right" />}
      </nav>
    </article>
  );
}

/** Uma linha da tabela de especificações. */
function Spec({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-8 gap-y-1 border-t border-border py-3 sm:col-span-2 sm:grid-cols-subgrid sm:items-center">
      <dt className="font-mono text-xs uppercase tracking-wide text-muted-foreground">{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Sibling({ project, label, className }: { project: { slug: string; title: string }; label: string; className?: string }) {
  return (
    <p className={className}>
      <span className="block font-mono text-xs text-muted-foreground">{label}</span>
      <Link href={{ pathname: "/projetos/[slug]", params: { slug: project.slug } }} className={linkClass}>
        {project.title}
      </Link>
    </p>
  );
}
