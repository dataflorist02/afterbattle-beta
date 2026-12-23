import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

function files(root: string): string[] {
  if (!existsSync(root)) return [];
  return readdirSync(root).flatMap((name) => {
    const path = `${root}/${name}`;
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

describe("E5 checkpoint checks (spec 20 E5 step 4, spec 25 §8)", () => {
  it("has no color literal outside tokens.css and no alpha.css", () => {
    const sources = files("src").filter(
      (path) =>
        /\.(css|tsx?)$/.test(path) && !path.endsWith("tokens.css") && !/\.test\.tsx?$/.test(path),
    );
    expect(existsSync("src/alpha.css")).toBe(false);
    for (const path of sources) {
      const text = readFileSync(path, "utf8");
      expect(text, path).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|oklch\(/);
      expect(text, path).not.toContain("alpha.css");
    }
  });

  it("ships no game graphics: only allowed images, fonts and synthetic screenshots", () => {
    const images = [
      ...files("src"),
      ...files("public"),
      ...files("src-tauri/icons"),
      ...files("docs"),
    ].filter((path) => /\.(png|jpe?g|dds|webp|gif|bmp|svg)$/i.test(path));
    for (const path of images) {
      // docs/design/brand/: the original Afterbattle mark (spec 29 §4), no game motifs.
      // docs/design/rc/: the accepted 1.0 RC mockups, with placeholders for game pictures.
      // docs/design/zar/, docs/design/damast/: spec 33 and 34 mockups, synthetic data (D19).
      // src/features/damast/reference/: spec 34 §5 reference plates drawn from synthetic data.
      const allowed =
        path.startsWith("src-tauri/icons/") ||
        path.startsWith("docs/status/screens/") ||
        path.startsWith("docs/design/brand/") ||
        path.startsWith("docs/design/rc/") ||
        path.startsWith("docs/design/zar/") ||
        path.startsWith("docs/design/damast/") ||
        // docs/mockups/rc5/: the author's rc.5 mockups (spec 36), synthetic data, no game art.
        path.startsWith("docs/mockups/rc5/") ||
        // docs/mockups/1-1/: the 1.1 mockup's screens and background frames (spec 38), synthetic.
        path.startsWith("docs/mockups/1-1/") ||
        /^src\/features\/damast\/reference\/(hot|flat|cool)\.png$/.test(path) ||
        // src/assets/live/: seven frames of the author's own shader, for a GPU without WebGL2
        // (spec 38, 2B); frames.test.ts compares them with the mockup's.
        /^src\/assets\/live\/[a-z]+\.jpg$/.test(path) ||
        path === "public/favicon.svg";
      expect(allowed, path).toBe(true);
      expect(statSync(path).size, path).toBeLessThan(2_000_000);
    }
  });
});

describe("README logo (spec 29 §4)", () => {
  it("shows the mark for the reader's theme, from the brand files only", () => {
    const readme = readFileSync("README.md", "utf8");
    const picture = /<picture>[\s\S]*?<\/picture>/.exec(readme)?.[0] ?? "";
    expect(readme.indexOf("<picture>")).toBeLessThan(readme.indexOf("# Afterbattle"));
    expect(picture).toContain(
      '<source media="(prefers-color-scheme: dark)" srcset="docs/design/brand/afterbattle-mark-dark-192.png">',
    );
    expect(picture).toContain(
      '<source media="(prefers-color-scheme: light)" srcset="docs/design/brand/afterbattle-mark-light-192.png">',
    );
    expect(picture).toMatch(/<img [^>]*src="docs\/design\/brand\/afterbattle-mark-light-192\.png"/);
    expect(picture).toMatch(/alt="Afterbattle"/);
    for (const [, path] of picture.matchAll(/(?:srcset|src)="([^"]+)"/g)) {
      expect(path).toMatch(/^docs\/design\/brand\//);
      expect(existsSync(path), path).toBe(true);
    }
  });
});

describe("CI (spec 20 E8)", () => {
  const ci = readFileSync(".github/workflows/ci.yml", "utf8");

  it("pins every action to a full commit SHA", () => {
    const uses = [...ci.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)].map((match) => match[1]);
    expect(uses.length).toBeGreaterThan(0);
    for (const action of uses) expect(action, action).toMatch(/^[\w.-]+\/[\w.-]+@[0-9a-f]{40}$/);
  });

  it("runs test, audit and build jobs with read-only permissions", () => {
    expect(ci).toMatch(/^permissions:\s*\n\s+contents:\s*read/m);
    for (const job of ["test", "audit", "build"]) expect(ci).toMatch(new RegExp(`^  ${job}:`, "m"));
    expect(ci).toContain("cargo audit");
    expect(ci).toContain("pnpm audit --prod --audit-level high");
    expect(ci).toContain("pnpm tauri build");
    // The build job keeps the installer and its checksum as an artifact, without secrets.
    expect(ci).toContain("actions/upload-artifact@");
    expect(ci).toContain("SHA256SUMS.txt");
    expect(ci).not.toMatch(/secrets\./);
  });
});

describe("release script (spec 20 E8)", () => {
  it("builds the NSIS installer from a clean tree and writes SHA256SUMS.txt", () => {
    const script = readFileSync("scripts/release.ps1", "utf8");
    expect(script).toContain("git status --porcelain");
    expect(script).toContain("pnpm tauri build --bundles nsis");
    expect(script).toContain("Get-FileHash -Algorithm SHA256");
    expect(script).toContain("SHA256SUMS.txt");
    expect(script).toContain("src-tauri\\Cargo.toml");
    // It never publishes anything.
    expect(script).not.toMatch(/git push|git tag|gh release|Invoke-WebRequest|curl/);
  });
});

describe("no destructive tool in the test suite (spec 20 E8, N9)", () => {
  it("keeps destructive tools out of src-tauri/tests: no test reaches %APPDATA%", () => {
    for (const path of files("src-tauri/tests"))
      expect(readFileSync(path, "utf8"), path).not.toMatch(/APPDATA|LOCALAPPDATA/);
  });
});
