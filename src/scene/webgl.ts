/** WebGL emulado no processador: a cena existiria, mas a página travaria. */
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|basic render/i;

/** Só WebGL 2 com placa de vídeo. O contexto de teste é liberado: o navegador limita quantos existem. */
export function hasWebGL(): boolean {
  if (window.__forceScene) return true;
  try {
    const context = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (!context) return false;
    const info = context.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(context.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER));
    context.getExtension("WEBGL_lose_context")?.loseContext();
    return !SOFTWARE_RENDERER.test(renderer);
  } catch {
    return false;
  }
}
