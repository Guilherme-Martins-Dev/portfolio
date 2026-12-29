const themes = [
  { theme: "claro", className: "dark:hidden" },
  { theme: "escuro", className: "hidden dark:block" },
];

/**
 * Imagem estática da cena, para quem não tem WebGL com placa de vídeo ou perdeu o contexto. Gerada
 * por `scripts/render-poster.mjs`, uma por idioma porque as telas têm texto. Decorativa como o canvas. Só em telas
 * largas, onde há espaço ao lado do texto; a do tema escondido não é baixada.
 */
export function SceneFallback({ locale }: { locale: string }) {
  return (
    <div
      data-scene-fallback
      className="absolute inset-0 hidden transition-opacity duration-[400ms] ease-out md:block starting:opacity-0"
    >
      {themes.map(({ theme, className }) => (
        // eslint-disable-next-line @next/next/no-img-element -- já está no tamanho e no formato finais
        <img
          key={theme}
          src={`/scene/mesa-desktop-${locale}-${theme}.webp`}
          alt=""
          width={1600}
          height={900}
          loading="lazy"
          className={`size-full object-contain object-right ${className}`}
        />
      ))}
    </div>
  );
}
