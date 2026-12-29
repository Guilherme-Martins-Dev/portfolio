import { z } from "zod";

import { defineCollection, technologySchema } from "@/lib/schemas";

// Só tecnologias citadas nas notas dos projetos (docs/pesquisa/02-conteudo.md §2.3) e linguagens usadas neles.
// Logos: simple-icons (origem e licença em public/logos/LICENCAS.md). SQL, React Three Fiber e CadQuery não têm logo no pacote.
// TODO(guilherme): informar `status` (usada | conhecida | estudo) de cada uma e completar com a stack real de cada projeto (linguagens, frameworks, bancos, serviços de IA).
export const technologies = defineCollection("technologies", z.array(technologySchema), [
  { id: "typescript", name: "TypeScript", area: "linguagem", logo: "/logos/typescript.svg" },
  { id: "python", name: "Python", area: "linguagem", logo: "/logos/python.svg" },
  { id: "sql", name: "SQL", area: "linguagem" },
  { id: "javascript", name: "JavaScript", area: "linguagem", logo: "/logos/javascript.svg" },
  { id: "react-three-fiber", name: "React Three Fiber", area: "3d" },
  { id: "arduino", name: "Arduino", area: "hardware", logo: "/logos/arduino.svg" },
  { id: "cadquery", name: "CadQuery", area: "3d" },
  { id: "moodle", name: "Moodle", area: "integracao", logo: "/logos/moodle.svg", destaque: true },
  { id: "whatsapp", name: "WhatsApp", area: "integracao", logo: "/logos/whatsapp.svg" },
]);
