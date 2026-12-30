/* eslint-disable @next/next/no-img-element -- arquivos locais já em webp no tamanho de exibição */
import { useTranslations } from "next-intl";

import type { Project } from "@/lib/schemas";

type Media = NonNullable<Project["media"]>;
type Shot = Media["gallery"][number];

const FRAME = "w-full rounded-lg border border-border bg-card";
/** Tamanho dos arquivos de cada formato: reserva o espaço antes de a imagem chegar. */
const SIZE = { tela: [1280, 720], quadrado: [480, 480], celular: [390, 780] } as const;

function Figure({ shot, locale }: { shot: Shot; locale: "pt" | "en" }) {
  const [width, height] = SIZE[shot.shape];
  return (
    <figure className="flex flex-col gap-2">
      <img
        src={shot.src}
        alt={shot.caption[locale]}
        width={width}
        height={height}
        loading="lazy"
        className={`${FRAME} ${shot.shape === "tela" ? "aspect-video object-contain" : "h-auto"}`}
      />
      <figcaption className="text-sm text-muted-foreground">{shot.caption[locale]}</figcaption>
    </figure>
  );
}

/** Demonstração da ficha: a captura principal, o vídeo (se houver) e a galeria agrupada por formato. */
export function Showcase({ media, locale }: { media: Media; locale: "pt" | "en" }) {
  const t = useTranslations("CaseStudy");
  const of = (shape: Shot["shape"]) => media.gallery.filter((shot) => shot.shape === shape);
  const groups = [
    { shots: of("quadrado"), className: "grid grid-cols-2 gap-4 md:grid-cols-4" },
    { shots: of("tela"), className: "grid gap-6 md:grid-cols-2 [&>*:last-child:nth-child(odd)]:md:col-span-2" },
    { shots: of("celular"), className: "mx-auto grid w-full max-w-[17rem] gap-4" },
  ].filter((group) => group.shots.length > 0);

  return (
    <section aria-labelledby="ficha-demo" className="flex flex-col gap-6">
      <h2 id="ficha-demo" className="font-display text-3xl">
        {t("showcase")}
      </h2>
      <img src={media.image} alt={media.alt[locale]} className={`${FRAME} h-auto`} />
      {media.video && (
        <div className="grid items-center gap-6 md:grid-cols-[minmax(0,22rem)_1fr]">
          <video controls muted loop playsInline preload="none" poster={media.poster} aria-label={t("video")} className={`${FRAME} mx-auto max-w-sm`}>
            <source src={media.video} type="video/webm" />
          </video>
          {media.videoCaption && <p className="text-lg leading-relaxed text-muted-foreground">{media.videoCaption[locale]}</p>}
        </div>
      )}
      {groups.map((group) => (
        <div key={group.shots[0].src} className={group.className}>
          {group.shots.map((shot) => (
            <Figure key={shot.src} shot={shot} locale={locale} />
          ))}
        </div>
      ))}
    </section>
  );
}
