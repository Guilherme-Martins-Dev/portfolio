import { HOME_SECTIONS, SITE_PAGES, type HomeSectionId } from "@/components/layout/sections";
import type { Experience, PortfolioEvent, Study } from "./schemas";

/**
 * O que aparece no site (D26): seção ou página sem conteúdo some da Home, do menu, do rodapé, do
 * indicador lateral, da cena e do sitemap, e volta sozinha com o primeiro item cadastrado. Funções
 * puras; `home-data.ts` as liga ao conteúdo publicado.
 */
export type VisibilityInput = {
  experience: readonly Experience[];
  events: readonly PortfolioEvent[];
  studies: readonly Study[];
  /** Há algum canal de contato: perfil, e-mail ou formulário. */
  hasContact: boolean;
};

export type SitePage = (typeof SITE_PAGES)[number]["pathname"];

/** Seções da Home com conteúdo, na ordem do briefing. */
export function visibleSections({ experience, events, hasContact }: VisibilityInput): HomeSectionId[] {
  const hidden: Partial<Record<HomeSectionId, boolean>> = {
    experience: experience.length === 0,
    // A linha do tempo da Home só mostra eventos com data.
    events: !events.some((event) => event.date),
    contact: !hasContact,
  };
  return HOME_SECTIONS.map((section) => section.id).filter((id) => !hidden[id]);
}

/** Páginas internas com conteúdo, na ordem da navegação. As outras respondem 404. */
export function visiblePages({ experience, events, studies, hasContact }: VisibilityInput): SitePage[] {
  const hidden: Partial<Record<SitePage, boolean>> = {
    "/experiencia": experience.length === 0,
    "/eventos": events.length === 0,
    "/estudos": studies.length === 0,
    "/contato": !hasContact,
  };
  return SITE_PAGES.map((page) => page.pathname).filter((pathname) => !hidden[pathname]);
}
