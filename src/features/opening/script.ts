import { REDUCE_MOTION_STORAGE_KEY, REDUCED_MOTION_QUERY } from "@/motion/preference";

/** Chave do sessionStorage: a abertura aparece uma vez por sessão. */
export const OPENING_SEEN_KEY = "opening-seen";
/** Atributo do <html> enquanto a abertura cobre a página; "leaving" enquanto ela se dissolve. */
export const OPENING_ATTRIBUTE = "data-opening";
/** Teto absoluto, independente do React e da cena: passou disso, a página aparece. */
export const OPENING_MAX_MS = 4000;

/**
 * Script inline do <head>: decide, antes do primeiro desenho, se a abertura cobre a página. Sem
 * JavaScript, com erro, com movimento reduzido, fora da Home, com âncora no endereço ou já vista na
 * sessão, o atributo não é posto e o CSS nem mostra a camada. Pular (botão), Esc, rolar ou levar o
 * foco para fora dela valem desde já, antes da hidratação.
 */
export const openingScript = `(function(){try{var d=document.documentElement,A=${JSON.stringify(OPENING_ATTRIBUTE)},K=${JSON.stringify(OPENING_SEEN_KEY)};if(window.__noOpening||!/^\\/(pt|en)\\/?$/.test(location.pathname)||location.hash||matchMedia(${JSON.stringify(REDUCED_MOTION_QUERY)}).matches)return;try{if(localStorage.getItem(${JSON.stringify(REDUCE_MOTION_STORAGE_KEY)})==="on")return}catch(e){}if(sessionStorage.getItem(K))return;sessionStorage.setItem(K,"1");window.__openingStart=performance.now();d.setAttribute(A,"");var E=["keydown","click","wheel","touchmove","focusin"];function end(){d.removeAttribute(A);E.forEach(function(n){removeEventListener(n,on,true)})}function on(e){if(!d.hasAttribute(A))return;var t=e.target,o=t&&t.closest&&t.closest("[data-opening-overlay]");if(e.type==="keydown"&&e.key!=="Escape")return;if(e.type==="click"&&!(t.closest&&t.closest("[data-opening-skip]")))return;if(e.type==="focusin"&&o)return;end()}E.forEach(function(n){addEventListener(n,on,{capture:true,passive:true})});setTimeout(end,${OPENING_MAX_MS})}catch(e){}})()`;
