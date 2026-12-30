import { describe, expect, it } from "vitest";

import { projects } from "@/content";
import { caseStudies } from "#site/content";

describe("consistência entre projects.ts e os estudos de caso", () => {
  it("title e summary são iguais nos dois lugares, em pt e en", () => {
    for (const study of caseStudies) {
      const project = projects.find((p) => p.slug === study.slug)!;
      expect(study.title, study.path).toBe(project.title);
      expect(study.summary, study.path).toBe(project.summary[study.locale]);
    }
  });
});
