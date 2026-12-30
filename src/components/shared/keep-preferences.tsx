"use client";

import { useLocale } from "next-intl";
import { useLayoutEffect } from "react";

import { REDUCE_MOTION_ATTRIBUTE, REDUCE_MOTION_STORAGE_KEY } from "@/motion/preference";
import { THEME_STORAGE_KEY } from "./theme-script";

/**
 * Trocar de idioma redesenha o <html> com o tema claro do servidor e sem os atributos que os scripts do
 * <head> puseram (eles não rodam de novo). Aqui a escolha salva volta antes do próximo desenho.
 */
export function KeepPreferences() {
  const locale = useLocale();
  useLayoutEffect(() => {
    const root = document.documentElement;
    try {
      const theme = localStorage.getItem(THEME_STORAGE_KEY);
      const system = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      root.setAttribute("data-theme", theme === "light" || theme === "dark" ? theme : system);
      if (localStorage.getItem(REDUCE_MOTION_STORAGE_KEY) === "on") root.setAttribute(REDUCE_MOTION_ATTRIBUTE, "");
    } catch {
      // localStorage indisponível: fica o que o servidor mandou.
    }
  }, [locale]);
  return null;
}
