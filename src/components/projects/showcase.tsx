/* eslint-disable @next/next/no-img-element -- arquivos locais já em webp no tamanho de exibição */
import { useTranslations } from "next-intl";

import type { Project } from "@/lib/schemas";

type Media = NonNullable<Project["media"]>;
type Shot = Media["gallery"][number];

const FRAME = "w-full rounded-lg border border-border bg-card";
/** Capturas principais fora do padrão 1280×720, pelo tamanho real do arquivo (o teste confere). */
const MAIN_SIZE: Record<string, readonly [number, number]> = {
  "/projetos/neurosim-3d.webp": [1280, 600],
  "/projetos/moodle-banner.webp": [1150, 417],
};
/** Tamanho do poster do vídeo (hoje há um só, o do NeuroSim). */
const POSTER_SIZE = [680, 720] as const;
/** Tamanho dos arquivos de cada formato: reserva o espaço antes de a imagem chegar. */
const SIZE = { tela: [1280, 720], quadrado: [480, 480], celular: [390, 780] } as const;

/** Captura de celular: altura limitada, sem distorcer, para não passar muito da captura principal. */
const PHONE = "mx-auto h-auto max-h-[26rem] w-auto max-w-full rounded-lg border border-border bg-card";

function Figure({ shot, locale }: { shot: Shot; locale: "pt" | "en" }) {
  const [width, height] = SIZE[shot.shape];
  return (
    <figure className="flex flex-col gap-2">
      <img
        src={shot.src}
        // A legenda visível já descreve a imagem: repetir no alt faz o leitor de tela ler duas vezes.
        alt=""
        width={width}
        height={height}
        loading="lazy"
        className={shot.shape === "celular" ? PHONE : `${FRAME} ${shot.shape === "tela" ? "aspect-video object-contain" : "h-auto"}`}
      />
      <figcaption className="text-sm text-muted-foreground">{shot.caption[locale]}</figcaption>
    </figure>
  );
}

/** Demonstração da ficha: a captura principal, o vídeo (se houver) e a galeria agrupada por formato. */
export function Showcase({ media, locale }: { media: Media; locale: "pt" | "en" }) {
  const t = useTranslations("CaseStudy");
  const of = (shape: Shot["shape"]) => media.gallery.filter((shot) => shot.shape === shape);
  const phones = of("celular");
  const groups = [
    { shots: of("quadrado"), className: "grid grid-cols-2 gap-4 md:grid-cols-4" },
    { shots: of("tela"), className: "grid gap-6 md:grid-cols-2 [&>*:last-child:nth-child(odd)]:md:col-span-2" },
  ].filter((group) => group.shots.length > 0);
  const [width, height] = MAIN_SIZE[media.image] ?? SIZE.tela;
  const main = <img src={media.image} alt={media.alt[locale]} width={width} height={height} className={`${FRAME} h-auto`} />;

  return (
    <section aria-labelledby="ficha-demo" className="flex flex-col gap-6">
      <h2 id="ficha-demo" className="font-display text-3xl">
        {t("showcase")}
      </h2>
      {phones.length > 0 ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_14rem] lg:items-start">
          {main}
          <div className="mx-auto grid w-full max-w-[13rem] gap-4 lg:max-w-none">
            {phones.map((shot) => (
              <Figure key={shot.src} shot={shot} locale={locale} />
            ))}
          </div>
        </div>
      ) : (
        main
      )}
      {media.video && (
        <div className="grid items-center gap-6 md:grid-cols-[minmax(0,22rem)_1fr]">
          <video controls muted loop playsInline preload="none" poster={media.poster} width={POSTER_SIZE[0]} height={POSTER_SIZE[1]} aria-label={t("video")} className={`${FRAME} mx-auto h-auto max-w-sm`}>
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
