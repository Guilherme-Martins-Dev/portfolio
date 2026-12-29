import { useTranslations } from "next-intl";

import { CountUp } from "@/components/motion/count-up";
import { getHomeIndicators } from "@/lib/home-data";

/**
 * Indicadores (D05): calculados dos dados, em 2×2 dentro de #about, na coluna do texto. Zero itens = o indicador não aparece;
 * sem nenhum indicador, o bloco inteiro não aparece (nada de números decorativos).
 */
export async function Indicators() {
  const indicators = await getHomeIndicators();
  if (indicators.length === 0) return null;

  return <IndicatorsView indicators={indicators} />;
}

function IndicatorsView({ indicators }: { indicators: { key: string; value: number }[] }) {
  const t = useTranslations("About");
  const tStats = useTranslations("Stats");

  return (
    <div className="flex flex-col gap-4">
      <h3 id="about-indicadores" className="font-mono text-sm uppercase tracking-wide text-muted-foreground">
        {t("stats")}
      </h3>
      <ul aria-labelledby="about-indicadores" className="grid grid-cols-[repeat(2,minmax(0,10rem))] gap-6">
        {indicators.map((indicator, index) => (
          <li key={indicator.key} className="flex flex-col gap-1">
            <CountUp value={indicator.value} index={index} className="font-display text-5xl" />
            <span className="text-sm text-muted-foreground">{tStats(indicator.key)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
