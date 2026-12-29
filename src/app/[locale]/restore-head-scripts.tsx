"use client";

import { useLayoutEffect } from "react";

import { themeScript } from "@/components/shared/theme-script";
import { reduceMotionScript } from "@/motion/preference";

/**
 * No 404 o React monta a página inteira no cliente, e os scripts inline do layout não executam.
 * Aqui eles rodam de novo, para o tema e o "reduzir efeitos" valerem.
 */
export function RestoreHeadScripts() {
  useLayoutEffect(() => {
    const script = document.createElement("script");
    script.text = `${themeScript};${reduceMotionScript}`;
    document.head.appendChild(script);
    script.remove();
  }, []);
  return null;
}
