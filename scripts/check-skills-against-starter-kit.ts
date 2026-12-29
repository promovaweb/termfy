/**
 * Check paths and package scripts cited by the framework skills against the
 * starter kits in sibling folders.
 *
 * Common files (SKILL.md and root references/*.md) are checked against the
 * Bun kit, the only kit that exists today, for the paths they still cite
 * (docs/, specs/ and the like). Each references/<stack>/*.md is checked
 * against the kit of its own stack. A stack whose kit folder is missing is
 * skipped with a warning, so references/go/ can be written before
 * termfy-starter-kit-go exists.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/** Sibling folder of the starter kit for each stack. */
export const KIT_FOLDERS: Record<string, string> = {
  bun: "termfy-starter-kit-bun",
  go: "termfy-starter-kit-go",
};

function markdownIn(folder: string): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => join(folder, entry.name));
}

/**
 * List the common files: SKILL.md and root references/*.md. Subfolders hold
 * stack material, third-party copies or examples and stay out.
 */
export function skillFiles(root: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const directory = join(root, entry.name);
    const skill = join(directory, "SKILL.md");
    if (existsSync(skill)) files.push(skill);
    files.push(...markdownIn(join(directory, "references")));
  }
  return files.sort();
}

/** List references/<stack>/*.md of every skill, without descending further. */
export function stackFiles(root: string, stack: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    files.push(...markdownIn(join(root, entry.name, "references", stack)));
  }
  return files.sort();
}

function pathExists(path: string, starterRoot: string): boolean {
  // Template filenames and globs must match at least one existing kit path.
  const pattern = path.replace(/<[^>]+>/g, "*");
  if (pattern.includes("*")) {
    return new Bun.Glob(pattern).scanSync({ cwd: starterRoot, onlyFiles: false, dot: true }).next().done === false;
  }
  return existsSync(resolve(starterRoot, path));
}

/** Report every cited kit path or package script that does not exist. */
export function checkReferences(
  text: string,
  file: string,
  starterRoot: string,
  scripts: Record<string, unknown>,
): string[] {
  const failures: string[] = [];
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    const location = `${file}:${index + 1}`;
    // Accept plain text, inline code, code blocks and Markdown link targets.
    // Avoid matching a suffix inside an absolute path, URL or relative import.
    const paths = new Set([...line.matchAll(
      /(?<![\w./-])((?:src|scripts|template|tests|docs|\.github)\/(?:<[^>\r\n]+>|[\w.*\/-])*)/g,
    )].map((match) => match[1]!.replace(/[.]+$/, "")));
    for (const path of paths) {
      if (!pathExists(path, starterRoot)) failures.push(`${location}: missing path ${path}`);
    }
    const commands = new Set([...line.matchAll(/\bbun[ \t]+run[ \t]+([\w:./-]+)/g)]
      .map((match) => match[1]!));
    for (const command of commands) {
      // `bun run src/main.ts` invokes a file, already checked as a path.
      if (command.includes("/")) continue;
      if (!Object.hasOwn(scripts, command)) {
        failures.push(`${location}: missing package script ${command}`);
      }
    }
  }
  return failures;
}

/** Read the package scripts of a kit; a kit without package.json has none. */
export function kitScripts(kitRoot: string): Record<string, unknown> {
  const packagePath = join(kitRoot, "package.json");
  if (!existsSync(packagePath)) return {};
  const pkg = JSON.parse(readFileSync(packagePath, "utf8"));
  if (!pkg.scripts || typeof pkg.scripts !== "object" || Array.isArray(pkg.scripts)) {
    throw new Error(`${packagePath}: expected a scripts object`);
  }
  return pkg.scripts;
}

export type StackCheck = { stack: string; files: number; failures: string[]; skipped?: string };

/**
 * Check the files of one stack (or the common files, when `files` is given)
 * against a kit root. A missing kit with files to check is a skip, not a failure.
 */
export function checkStack(
  frameworkRoot: string,
  stack: string,
  kitRoot: string,
  files = stackFiles(join(frameworkRoot, "skills"), stack),
): StackCheck {
  if (!files.length) return { stack, files: 0, failures: [] };
  if (!existsSync(kitRoot)) {
    return { stack, files: files.length, failures: [], skipped: `${kitRoot} not found` };
  }
  const scripts = kitScripts(kitRoot);
  const failures = files.flatMap((file) => checkReferences(
    readFileSync(file, "utf8"), file.slice(frameworkRoot.length + 1), kitRoot, scripts,
  ));
  return { stack, files: files.length, failures };
}

function main(): void {
  const frameworkRoot = resolve(dirname(import.meta.path), "..");
  try {
    if (process.argv.length > 3) throw new Error("Usage: bun run skills:check-paths [bun-starter-kit-path]");
    const kitRoot = (stack: string) => stack === "bun" && process.argv[2]
      ? resolve(process.argv[2])
      : resolve(frameworkRoot, "..", KIT_FOLDERS[stack]!);
    const common = skillFiles(join(frameworkRoot, "skills"));
    if (!common.length) throw new Error("No skill files found");
    const bunKit = kitRoot("bun");
    if (!existsSync(join(bunKit, "package.json"))) throw new Error(`${bunKit}: starter kit not found`);
    const results = [
      { ...checkStack(frameworkRoot, "bun", bunKit, common), stack: "common" },
      ...Object.keys(KIT_FOLDERS).map((stack) => checkStack(frameworkRoot, stack, kitRoot(stack))),
    ];
    let failed = false;
    for (const result of results) {
      if (result.skipped) {
        console.warn(`! references/${result.stack}/ skipped in ${result.files} files: ${result.skipped}`);
        continue;
      }
      for (const failure of result.failures) console.error(`✗ ${failure}`);
      failed ||= result.failures.length > 0;
      if (!result.failures.length && result.files) {
        const target = result.stack === "common" ? bunKit : kitRoot(result.stack);
        console.log(`✓ ${result.stack}: paths and package scripts checked in ${result.files} files against ${target}`);
      }
    }
    if (failed) process.exitCode = 1;
  } catch (error) {
    console.error(`✗ ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}

if (import.meta.main) main();
