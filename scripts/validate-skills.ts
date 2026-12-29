/**
 * Validate the skill library in skills/.
 *
 * Every skill needs a SKILL.md whose frontmatter has `name` equal to the folder
 * name and a filled `description`, plus a references/ folder with at least one
 * file. Relative links are checked in SKILL.md, in root references/*.md and in
 * references/<stack>/*.md.
 *
 * The library separates product rules from language details:
 * - SKILL.md and root references/*.md are common to every stack and must not
 *   cite stack terms (see STACK_TERMS). The `## Linguagem do projeto` section
 *   and termfy/references/stacks.md are the only exceptions.
 * - references/<stack>/ holds what belongs to one starter kit. Only the
 *   stacks in STACKS exist, and each folder needs a guide.md.
 * - Folders with a `.terceiros` marker hold third-party documentation and
 *   are skipped. `examples` and `opencli` are allowed reference folders.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

/** Stacks with a starter kit, each one a folder under references/. */
export const STACKS = ["bun", "go"] as const;

/** Reference folders that are neither stacks nor third-party copies. */
export const ALLOWED_REFERENCE_FOLDERS = ["examples", "opencli"];

/** Section of SKILL.md allowed to name the stacks. */
export const LANGUAGE_SECTION = "## Linguagem do projeto";

/** Common file allowed to cite every stack: the equivalence table. */
export const STACKS_TABLE = join("termfy", "references", "stacks.md");

/**
 * Terms that mark stack-specific text, matched case-insensitively. A path
 * segment such as references/bun/guide.md names the folder, not the stack,
 * and kit names such as termfy-starter-kit-bun are not flagged.
 */
export const STACK_TERMS: { label: string; pattern: RegExp }[] = [
  { label: "bun", pattern: /(?<![\w/-])bun(?![\w/-])/i },
  { label: "bunx", pattern: /(?<![\w-])bunx(?![\w-])/i },
  { label: "opentui", pattern: /(?<![\w-])opentui(?![\w-])/i },
  { label: "zod", pattern: /(?<![\w-])zod(?![\w-])/i },
  { label: "typescript", pattern: /(?<![\w-])typescript(?![\w-])/i },
  { label: "package.json", pattern: /package\.json/i },
  { label: "src/", pattern: /(?<![\w./-])src\//i },
  { label: ".ts/.tsx", pattern: /\w\.tsx?(?![\w-])/i },
];

/** Remove the `## Linguagem do projeto` section, keeping line numbers. */
export function withoutLanguageSection(text: string): string {
  const lines = text.split(/\r?\n/);
  let inside = false;
  return lines.map((line) => {
    if (/^## /.test(line)) inside = line.trim() === LANGUAGE_SECTION;
    return inside ? "" : line;
  }).join("\n");
}

/** Report each stack term cited by a common file, with its line. */
export function findStackTerms(text: string, file: string): string[] {
  const failures: string[] = [];
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    for (const term of STACK_TERMS) {
      if (term.pattern.test(line)) {
        failures.push(`${file}:${index + 1}: common file cites stack term "${term.label}"`);
      }
    }
  }
  return failures;
}

/** Report relative links that point to missing files. */
export function findBrokenLinks(text: string, file: string): string[] {
  const failures: string[] = [];
  for (const match of text.matchAll(/\]\(([^)#\s]+)(#[^)]*)?\)/g)) {
    const target = match[1] as string;
    // Schemes (https:, mailto:) and absolute site paths (/docs/...) are not files here.
    if (/^[a-z]+:/.test(target) || target.startsWith("/")) continue;
    if (!existsSync(resolve(dirname(file), target))) failures.push(`${file}: broken link to ${target}`);
  }
  return failures;
}

function markdownFiles(folder: string): string[] {
  return readdirSync(folder)
    .map((item) => join(folder, item))
    .filter((path) => statSync(path).isFile() && path.endsWith(".md"))
    .sort();
}

function validateFrontmatter(skill: string, name: string, text: string): string[] {
  const frontmatter = /^---\n([\s\S]*?)\n---/.exec(text);
  if (!frontmatter) return [`${skill}: missing frontmatter`];
  // The skills installer parses the frontmatter as YAML; a colon in an unquoted value skips the skill silently.
  try {
    Bun.YAML.parse(frontmatter[1] ?? "");
  } catch (error) {
    return [`${skill}: invalid frontmatter YAML (${error instanceof Error ? error.message : String(error)})`];
  }
  const failures: string[] = [];
  const declared = /^name:\s*(.+)$/m.exec(frontmatter[1] ?? "")?.[1]?.trim();
  const description = /^description:\s*(.+)$/m.exec(frontmatter[1] ?? "")?.[1]?.trim();
  if (declared !== name) failures.push(`${skill}: name "${declared}" differs from folder "${name}"`);
  if (!description || description.length < 20) failures.push(`${skill}: description missing or too short`);
  return failures;
}

/** Validate one skill folder; `root` is the skills/ folder. */
export function validateSkill(root: string, name: string): string[] {
  const folder = join(root, name);
  const skill = join(folder, "SKILL.md");
  if (!existsSync(skill)) return [`${folder}: missing SKILL.md`];
  const text = readFileSync(skill, "utf8");
  const failures = validateFrontmatter(skill, name, text);
  if (failures.some((failure) => failure.includes("frontmatter"))) return failures;

  const references = join(folder, "references");
  if (!existsSync(references) || readdirSync(references).length === 0) {
    failures.push(`${folder}: references/ empty or missing`);
  }

  const common = [skill, ...(existsSync(references) ? markdownFiles(references) : [])];
  const stackFiles: string[] = [];
  const stacks: string[] = [];
  if (existsSync(references)) {
    for (const entry of readdirSync(references, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const path = join(references, entry.name);
      if (existsSync(join(path, ".terceiros")) || ALLOWED_REFERENCE_FOLDERS.includes(entry.name)) continue;
      if (!(STACKS as readonly string[]).includes(entry.name)) {
        failures.push(`${path}: unknown reference folder; use a stack (${STACKS.join(", ")}), examples, opencli or a .terceiros copy`);
        continue;
      }
      stacks.push(entry.name);
      if (!existsSync(join(path, "guide.md"))) failures.push(`${path}: missing guide.md`);
      stackFiles.push(...markdownFiles(path));
    }
  }

  if (stacks.length && !text.split(/\r?\n/).some((line) => line.trim() === LANGUAGE_SECTION)) {
    failures.push(`${skill}: has references/<stack>/ but no "${LANGUAGE_SECTION}" section`);
  }

  for (const file of [...common, ...stackFiles]) {
    failures.push(...findBrokenLinks(readFileSync(file, "utf8"), file));
  }
  for (const file of common) {
    if (relative(root, file) === STACKS_TABLE) continue;
    const content = readFileSync(file, "utf8");
    failures.push(...findStackTerms(file === skill ? withoutLanguageSection(content) : content, file));
  }
  return failures;
}

/** Validate every skill under `root`. */
export function validateSkills(root: string): string[] {
  return readdirSync(root)
    .sort()
    .filter((name) => statSync(join(root, name)).isDirectory())
    .flatMap((name) => validateSkill(root, name));
}

if (import.meta.main) {
  const failures = validateSkills("skills");
  if (failures.length) {
    for (const failure of failures) console.error(`✗ ${failure}`);
    process.exit(1);
  }
  console.log("✓ skills valid");
}
