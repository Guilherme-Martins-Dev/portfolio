import { useTranslations } from "next-intl";

import { HomeSection } from "@/components/layout/home-section";
import { projects as allProjects } from "@/content";
import type { Project } from "@/lib/schemas";
import { getHomeProjects } from "@/lib/home-data";
import { MoreLink } from "./more-link";
import { ProjectCard } from "./project-card";

/**
 * Projetos (storyboard §4): todos os concluídos e, na subseção "Em desenvolvimento" (D06), os
 * destaques. Subseção sem projeto não aparece. No computador é uma coluna à esquerda, para nenhum
 * card ficar sobre a cena. No mergulho (variante `dive`), o espaço entre os cards separa um projeto do
 * outro, sem vazio entre o título e o primeiro, e o monitor da cena mostra o que está em foco.
 */
export function Projects() {
  const t = useTranslations("Sections");
  const tProjects = useTranslations("Projects");
  const { completed, inProgress } = getHomeProjects();

  return (
    <HomeSection
      id="projects"
      aria-labelledby="projects-titulo"
      className="mx-auto flex min-h-[80svh] w-full max-w-6xl flex-col justify-center gap-10 px-4 py-16 sm:px-6"
    >
      <h2 id="projects-titulo" className="font-display text-4xl sm:text-5xl">
        {t("projects")}
      </h2>
      <ProjectGroup id="projetos-concluidos" title={tProjects("completed")} projects={completed} />
      <ProjectGroup id="projetos-em-desenvolvimento" title={tProjects("inProgress")} projects={inProgress} />
      <MoreLink href="/projetos">{tProjects("viewAll", { count: allProjects.length })}</MoreLink>
    </HomeSection>
  );
}

function ProjectGroup({ id, title, projects }: { id: string; title: string; projects: Project[] }) {
  if (projects.length === 0) return null;

  return (
    <div className="flex flex-col gap-4 dive:[div+&]:mt-[15svh]">
      <h3 id={id} className="font-mono text-sm uppercase tracking-wide text-muted-foreground">
        {title}
      </h3>
      <ul aria-labelledby={id} className="grid gap-6 md:grid-cols-2 lg:max-w-lg lg:grid-cols-1 dive:max-w-[40%] dive:gap-[30svh]">
        {projects.map((project) => (
          <ProjectCard key={project.slug} project={project} />
        ))}
      </ul>
    </div>
  );
}
