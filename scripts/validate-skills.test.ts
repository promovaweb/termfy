import { afterEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { findStackTerms, validateSkill, validateSkills, withoutLanguageSection } from "./validate-skills.ts";

const temporaryDirectories: string[] = [];

function library(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "termfy-skills-"));
  temporaryDirectories.push(root);
  for (const [file, content] of Object.entries(files)) {
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  return root;
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

const frontmatter = "---\nname: sample\ndescription: Sample skill used by the validator tests only.\n---\n";
const languageSection = "## Linguagem do projeto\n\nAbra `references/<stack>/guide.md`; no kit Bun o tipo vem do Zod.\n\n";

test("accepts a common skill with a bun guide and the language section", () => {
  const root = library({
    "sample/SKILL.md": `${frontmatter}\n# Sample\n\n${languageSection}## Regras\n\nVeja [o guia](references/bun/guide.md).\n`,
    "sample/references/contract.md": "Saída em `--json`.\n",
    "sample/references/bun/guide.md": "Edite `src/main.ts` e rode `bun test`. Veja [o contrato](../contract.md).\n",
    "sample/references/bun/opentui/.terceiros": "",
    "sample/references/bun/opentui/page.md": "[outside](../missing.md)\n",
    "sample/references/examples/README.md": "",
  });
  expect(validateSkills(root)).toEqual([]);
});

test("reports stack terms in common files, outside the language section", () => {
  const root = library({
    "sample/SKILL.md": `${frontmatter}\n# Sample\n\nRode bun test.\n\n${languageSection}## Regras\n\nEdite src/app.ts com Zod.\n`,
    "sample/references/contract.md": "Leia o package.json e o TypeScript do @opentui/core.\n",
    "sample/references/bun/guide.md": "ok\n",
  });
  expect(validateSkill(root, "sample")).toEqual([
    `${join(root, "sample/SKILL.md")}:8: common file cites stack term "bun"`,
    `${join(root, "sample/SKILL.md")}:16: common file cites stack term "zod"`,
    `${join(root, "sample/SKILL.md")}:16: common file cites stack term "src/"`,
    `${join(root, "sample/SKILL.md")}:16: common file cites stack term ".ts/.tsx"`,
    `${join(root, "sample/references/contract.md")}:1: common file cites stack term "opentui"`,
    `${join(root, "sample/references/contract.md")}:1: common file cites stack term "typescript"`,
    `${join(root, "sample/references/contract.md")}:1: common file cites stack term "package.json"`,
  ]);
});

test("keeps the equivalence table of the termfy skill out of the term check", () => {
  const root = library({
    "termfy/SKILL.md": "---\nname: termfy\ndescription: Entry skill used by the validator tests only.\n---\n\nVeja `references/stacks.md`.\n",
    "termfy/references/stacks.md": "| Ação | Bun | Go |\n| testes | `bun test` | ainda sem kit |\n",
  });
  expect(validateSkills(root)).toEqual([]);
});

test("does not flag kit names or words that only contain a stack term", () => {
  expect(findStackTerms("Leia references/bun/guide.md. Clone termfy-starter-kit-bun; rode o binário com bundle e results.tsv.", "x.md")).toEqual([]);
  expect(findStackTerms("Use bun:sqlite", "x.md")).toEqual(['x.md:1: common file cites stack term "bun"']);
});

test("requires guide.md in each stack folder and the language section", () => {
  const root = library({
    "sample/SKILL.md": `${frontmatter}\n# Sample\n`,
    "sample/references/contract.md": "ok\n",
    "sample/references/bun/notes.md": "ok\n",
  });
  expect(validateSkill(root, "sample")).toEqual([
    `${join(root, "sample/references/bun")}: missing guide.md`,
    `${join(root, "sample/SKILL.md")}: has references/<stack>/ but no "## Linguagem do projeto" section`,
  ]);
});

test("rejects unknown reference folders that are not third-party copies", () => {
  const root = library({
    "sample/SKILL.md": `${frontmatter}\n# Sample\n`,
    "sample/references/contract.md": "ok\n",
    "sample/references/rust/guide.md": "ok\n",
    "sample/references/sdk/.terceiros": "",
    "sample/references/opencli/schema.json": "{}",
  });
  expect(validateSkill(root, "sample")).toEqual([
    `${join(root, "sample/references/rust")}: unknown reference folder; use a stack (bun, go), examples, opencli or a .terceiros copy`,
  ]);
});

test("checks links inside references/<stack>/*.md", () => {
  const root = library({
    "sample/SKILL.md": `${frontmatter}\n# Sample\n\n${languageSection}`,
    "sample/references/contract.md": "ok\n",
    "sample/references/bun/guide.md": "[gone](../missing.md)\n",
  });
  expect(validateSkill(root, "sample")).toEqual([
    `${join(root, "sample/references/bun/guide.md")}: broken link to ../missing.md`,
  ]);
});

test("blanks only the language section and keeps line numbers", () => {
  const text = "# A\n## Linguagem do projeto\nbun\n## Regras\nfim";
  expect(withoutLanguageSection(text)).toBe("# A\n\n\n## Regras\nfim");
});
