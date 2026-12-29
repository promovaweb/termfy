import { afterEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { checkReferences, checkStack, skillFiles, stackFiles } from "./check-skills-against-starter-kit.ts";

const temporaryDirectories: string[] = [];

function fixture(files: string[]): string {
  const root = mkdtempSync(join(tmpdir(), "termfy-paths-"));
  temporaryDirectories.push(root);
  for (const file of files) {
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, "");
  }
  return root;
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("checks inline and plain paths, placeholders, hidden globs and file commands", () => {
  const root = fixture(["src/main.ts", "src/cli/commands/about.ts", ".github/workflows/ci.yml"]);
  const text = [
    "`src/main.ts`, src/cli/commands/<name>.ts and .github/workflows/*.yml.",
    "bun run dev; bun run src/main.ts mcp",
    "[source](src/main.ts)",
  ].join("\n");
  expect(checkReferences(text, "skill.md", root, { dev: "bun run src/main.ts" })).toEqual([]);
});

test("reports every missing reference with its source line", () => {
  const root = fixture([]);
  expect(checkReferences([
    "`src/missing.ts` and docs/missing.md",
    "bun run missing:script",
    "tests/*.ts",
    "bun run scripts/missing.ts",
  ].join("\n"), "skill.md", root, {})).toEqual([
    "skill.md:1: missing path src/missing.ts",
    "skill.md:1: missing path docs/missing.md",
    "skill.md:2: missing package script missing:script",
    "skill.md:3: missing path tests/*.ts",
    "skill.md:4: missing path scripts/missing.ts",
  ]);
});

test("requires real spec files and scripts without temporary exceptions", () => {
  const root = fixture([]);
  const text = "src/spec/schema.ts src/spec/ src/cli/commands/spec.ts docs/spec.md tests/spec.test.ts bun run spec:check";
  expect(checkReferences(text, "skill.md", root, {})).toHaveLength(6);
  const complete = fixture([
    "src/spec/schema.ts", "src/cli/commands/spec.ts", "docs/spec.md", "tests/spec.test.ts",
  ]);
  expect(checkReferences(text, "skill.md", complete, { "spec:check": "bun run scripts/check-spec.ts" })).toEqual([]);
});

test("scans SKILL.md and root reference Markdown without descending into stack or third-party folders", () => {
  const root = fixture([
    "README.md", "sample/SKILL.md", "sample/references/guide.md",
    "sample/references/bun/guide.md", "sample/references/bun/opentui/third-party.md",
    "sample/references/bun/mcp-sdk/third-party.md",
    "sample/references/mcp-spec/third-party.md", "sample/references/schema.json",
  ]);
  expect(skillFiles(root)).toEqual([
    join(root, "sample/SKILL.md"), join(root, "sample/references/guide.md"),
  ]);
});

test("lists references/<stack>/*.md without descending into its subfolders", () => {
  const root = fixture([
    "sample/SKILL.md", "sample/references/guide.md", "sample/references/bun/guide.md",
    "sample/references/bun/testing.md", "sample/references/bun/examples/README.md",
    "sample/references/go/guide.md",
  ]);
  expect(stackFiles(root, "bun")).toEqual([
    join(root, "sample/references/bun/guide.md"), join(root, "sample/references/bun/testing.md"),
  ]);
  expect(stackFiles(root, "go")).toEqual([join(root, "sample/references/go/guide.md")]);
});

function framework(stack: string, text: string): string {
  const root = fixture([]);
  mkdirSync(join(root, "skills/sample/references", stack), { recursive: true });
  writeFileSync(join(root, "skills/sample/references", stack, "guide.md"), text);
  return root;
}

test("checks stack files against the kit of their stack", () => {
  const root = framework("bun", "`src/main.ts` and bun run dev\n");
  const passing = fixture(["src/main.ts"]);
  writeFileSync(join(passing, "package.json"), JSON.stringify({ scripts: { dev: "bun run src/main.ts" } }));
  expect(checkStack(root, "bun", passing)).toEqual({ stack: "bun", files: 1, failures: [] });
  const failing = fixture([]);
  writeFileSync(join(failing, "package.json"), JSON.stringify({ scripts: {} }));
  expect(checkStack(root, "bun", failing).failures).toEqual([
    "skills/sample/references/bun/guide.md:1: missing path src/main.ts",
    "skills/sample/references/bun/guide.md:1: missing package script dev",
  ]);
});

test("skips a stack whose kit folder does not exist yet", () => {
  const root = framework("go", "`src/missing.go`\n");
  const result = checkStack(root, "go", join(root, "missing-kit"));
  expect(result.failures).toEqual([]);
  expect(result.skipped).toContain("not found");
  expect(checkStack(root, "bun", join(root, "missing-kit"))).toEqual({ stack: "bun", files: 0, failures: [] });
});

test("does not treat URLs or relative imports as root paths", () => {
  const root = fixture([]);
  expect(checkReferences(
    'https://example.com/docs/page.md /tmp/src/main.ts "../src/main.ts"',
    "skill.md", root, {},
  )).toEqual([]);
});

test("checks Makefile targets, internal/ paths and go run ./tools/ commands", () => {
  const root = fixture(["internal/app/manifest.go", "tools/init/main.go"]);
  writeFileSync(join(root, "Makefile"), ".PHONY: validate opencli\nvalidate:\n\tgo test ./...\nopencli:\n\tgo run . --opencli\n");
  const okText = [
    "`internal/app/manifest.go` and `tools/init/main.go`",
    "make validate && make opencli",
    "go run ./tools/init --name mycli",
  ].join("\n");
  expect(checkReferences(okText, "go-guide.md", root, {})).toEqual([]);

  const badText = [
    "`internal/missing.go`",
    "make nonexistent",
    "go run ./tools/missing",
  ].join("\n");
  expect(checkReferences(badText, "go-guide.md", root, {})).toEqual([
    "go-guide.md:1: missing path internal/missing.go",
    "go-guide.md:2: missing Makefile target nonexistent",
    "go-guide.md:3: missing Go tool tools/missing",
  ]);
});
