"use client";

import { useRef } from "react";
import { gsap, SplitText, useMotionGSAP } from "@/motion/gsap";

/**
 * Parágrafo que se revela em linhas (storyboard §2). O texto está inteiro no HTML do servidor e
 * visível: sem JS ou com movimento reduzido nada é dividido nem escondido. Quando a animação é
 * permitida, o SplitText divide em linhas (com máscara) e cada linha sobe ao entrar na tela, uma
 * vez. `aria: "none"`: divididas só em linhas, as palavras continuam texto comum para o leitor de
 * tela (o `aria-label` que o SplitText poria não vale num `<p>`).
 */
export function RevealLines({ children, className }: { children: string; className?: string }) {
  const root = useRef<HTMLParagraphElement>(null);

  useMotionGSAP(
    ({ reduce }) => {
      const el = root.current;
      if (!el || reduce) return;
      const split = SplitText.create(el, {
        type: "lines",
        mask: "lines",
        aria: "none",
        autoSplit: true,
        onSplit: (self) =>
          gsap.from(self.lines, {
            yPercent: 110,
            duration: 0.8,
            ease: "power3.out",
            stagger: 0.12,
            scrollTrigger: { trigger: el, start: "top 85%", once: true },
          }),
      });
      return () => split.revert();
    },
    { dependencies: [children] },
  );

  return (
    <p ref={root} className={className}>
      {children}
    </p>
  );
}
