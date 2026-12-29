import type { MetadataRoute } from "next";

import { projects } from "@/content";
import { getVisibleCaseStudies } from "@/lib/case-studies";
import { getVisiblePages } from "@/lib/home-data";
import { buildSitemap, siteUrl } from "@/lib/seo";

/** /sitemap.xml (#24): páginas com conteúdo e a ficha de cada projeto, com hreflang em cada URL. */
export default function sitemap(): MetadataRoute.Sitemap {
  const studies = getVisibleCaseStudies();
  return buildSitemap(
    // Só o estudo de caso publicado traz data; estudo sem projeto cadastrado dá 404 e fica de fora.
    projects.flatMap(({ slug }) => [{ slug }, ...studies.filter((study) => study.slug === slug)]),
    siteUrl(),
    ["/", ...getVisiblePages()],
  );
}
