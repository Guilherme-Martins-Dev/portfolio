import { defineCollection, profileSchema } from "@/lib/schemas";

// TODO(guilherme): cidade e e-mail público.
export const profile = defineCollection("profile", profileSchema, {
  name: "Guilherme Martins Bezerra",
  alternateNames: ["Guilherme Martins"],
  headline: {
    pt: "Engenharia de Computação · Desenvolvimento Full-Stack · Inteligência Artificial",
    en: "Computer Engineering · Full-Stack Development · Artificial Intelligence",
  },
  bio: {
    pt: "Estudante de Engenharia de Computação e desenvolvedor interessado em construir soluções que conectam tecnologia, inteligência e pessoas.",
    en: "Computer Engineering student and developer interested in building solutions that connect technology, intelligence and people.",
  },
  areas: ["ia"],
  links: {
    github: "https://github.com/Guilherme-Martins-Dev",
    linkedin: "https://www.linkedin.com/in/guilherme-martins-developer/",
  },
});
