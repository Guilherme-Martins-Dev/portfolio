import { technologies } from "@/content/technologies";

/**
 * Fallback 2D da cena (sem WebGL ou com o contexto perdido): as mesmas tecnologias da cena 3D
 * numa grade estática de placas, com o logo (máscara CSS na cor do texto) ou o nome. Decorativo
 * como o canvas: a lista acessível das tecnologias fica nas páginas, não aqui.
 * Só aparece em telas largas, onde há espaço ao lado do texto.
 */
export function SceneFallback() {
  if (technologies.length === 0) return null;

  return (
    <div data-scene-fallback className="absolute top-1/4 right-[6%] hidden grid-cols-3 gap-4 md:grid">
      {technologies.map((tech) => (
        <div
          key={tech.id}
          className="grid size-24 place-items-center rounded-xl border border-[color-mix(in_oklab,var(--link)_45%,transparent)] bg-[color-mix(in_oklab,var(--background)_55%,transparent)] text-foreground/80 backdrop-blur-sm"
        >
          {tech.logo ? (
            <span
              className="block size-10 bg-current"
              style={{ mask: `url(${tech.logo}) center / contain no-repeat`, WebkitMask: `url(${tech.logo}) center / contain no-repeat` }}
            />
          ) : (
            <span className="px-2 text-center text-xs font-semibold leading-tight">{tech.name}</span>
          )}
        </div>
      ))}
    </div>
  );
}
