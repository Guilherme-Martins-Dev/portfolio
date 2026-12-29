"use client";

import { useEffect, useState } from "react";
import { Sparkles, ZapOff } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { motionPreference } from "@/motion/preference";
import { useReducedMotion, useUserReduceMotion } from "@/motion/use-reduced-motion";
import { cn } from "@/lib/utils";

/** Quanto a mensagem do clique fica na tela, em ms. */
const MESSAGE_MS = 2500;

const bubbleClass =
  "pointer-events-none absolute top-full right-0 z-10 mt-2 w-max max-w-64 rounded-md border border-border bg-popover px-3 py-1.5 text-xs text-popover-foreground shadow-md";

/**
 * Botão "Reduzir efeitos" do cabeçalho (04-3d-e-scroll §4.6). Liga o mesmo modo do
 * `prefers-reduced-motion`: sem pin/scrub, estados finais imediatos e cena 3D parada.
 * `aria-pressed` reflete a escolha da pessoa; o sistema continua valendo por cima dela.
 * No computador há uma dica no hover e no foco e uma mensagem curta ao clicar; com `showLabel`
 * (menu do celular) o rótulo e o estado ficam sempre em texto.
 */
export function ReduceMotionToggle({ showLabel = false }: { showLabel?: boolean }) {
  const t = useTranslations("ReduceMotion");
  const pressed = useUserReduceMotion();
  const reduced = useReducedMotion();
  const [clicks, setClicks] = useState(0);
  const [showMessage, setShowMessage] = useState(false);

  useEffect(() => {
    if (clicks === 0) return;
    const id = window.setTimeout(() => setShowMessage(false), MESSAGE_MS);
    return () => window.clearTimeout(id);
  }, [clicks]);

  function toggle() {
    motionPreference().setUserChoice(!pressed);
    setClicks((count) => count + 1);
    setShowMessage(true);
  }

  const Icon = pressed ? ZapOff : Sparkles;
  const state = t(reduced ? "on" : "off");

  return (
    <div className={cn("group/reduce relative", showLabel && "flex flex-wrap items-center gap-3")}>
      <Button
        variant="outline"
        size={showLabel ? "default" : "icon"}
        aria-pressed={pressed}
        aria-label={showLabel ? undefined : t("label")}
        data-reduce-motion-toggle
        onClick={toggle}
        className={cn(pressed && "bg-accent text-accent-foreground")}
      >
        <Icon aria-hidden="true" className={cn(reduced && "opacity-50")} />
        {showLabel && t("label")}
      </Button>
      {showLabel ? (
        <span role="status" className="text-sm text-muted-foreground">
          {state}
        </span>
      ) : (
        <>
          {!showMessage && (
            // Repete o nome do botão (ou explica o sistema): só visual.
            <span
              aria-hidden="true"
              data-reduce-motion-tip
              className={cn(bubbleClass, "hidden group-focus-within/reduce:block group-hover/reduce:block")}
            >
              {t(reduced && !pressed ? "system" : "label")}
            </span>
          )}
          <span role="status" className={showMessage ? bubbleClass : "sr-only"}>
            {showMessage && state}
          </span>
        </>
      )}
    </div>
  );
}
