import { readFileSync, readdirSync, statSync } from "node:fs";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ICON_NAMES, Icon } from "./Icon";

// Spec 35 P12: one icon set — 20 px, stroke 1.8, round ends; "?", "▾" and "›" are icons from it.
afterEach(cleanup);

function sources(root: string): string[] {
  return readdirSync(root).flatMap((name) => {
    const path = `${root}/${name}`;
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name) ? [path] : [];
  });
}

describe("the icon set (spec 35 P12)", () => {
  it("draws every icon at 20 px with a 1.8 px round stroke", () => {
    for (const name of ICON_NAMES) {
      const { container } = render(<Icon name={name} />);
      const svg = container.querySelector("svg")!;
      expect(svg, name).toHaveClass("icon", `icon-${name}`);
      expect(svg.getAttribute("width"), name).toBe("20");
      expect(svg.getAttribute("height"), name).toBe("20");
      expect(svg.getAttribute("stroke-width"), name).toBe("1.8");
      expect(svg.getAttribute("stroke-linecap"), name).toBe("round");
      expect(svg.getAttribute("stroke-linejoin"), name).toBe("round");
      expect(svg).toHaveAttribute("aria-hidden", "true");
      cleanup();
    }
  });

  it("keeps the stroke at 1.8 px whatever the icon's grid", () => {
    const css = readFileSync("src/styles/base.css", "utf8");
    expect(css).toMatch(/\.icon \*\s*\{\s*vector-effect:\s*non-scaling-stroke;\s*\}/);
  });

  it("holds the navigation icons, the check, the chevrons, help and info", () => {
    for (const name of [
      "overview",
      "session",
      "tanks",
      "goals",
      "history",
      "maps",
      "settings",
      "check",
      "chevron-right",
      "chevron-down",
      "help",
      "info",
    ])
      expect(ICON_NAMES, name).toContain(name);
  });

  it("leaves no icon drawn on its own and no '?', '▾' or '›' as a sign", () => {
    // Drawings that are not icons: the logo, the charts, the Damast legend marks, the vehicle and
    // map placeholders, the window's own buttons (as in Windows), the loading outline.
    const allowed: Record<string, number> = {
      "src/components/Icon.tsx": 1,
      "src/components/BrandMark.tsx": 1,
      // The logo as an SVG file for the card: a string, not a drawing on the screen.
      "src/features/damast/logo.tsx": 2,
      "src/components/DamageChart.tsx": 2,
      "src/pages/OverviewPage.tsx": 1,
      "src/features/damast/DamastInfo.tsx": 1,
      "src/components/ui.tsx": 2,
      "src/app/TitleBar.tsx": 1,
      "src/components/LoadingScreen.tsx": 1,
    };
    for (const path of sources("src")) {
      const text = readFileSync(path, "utf8");
      expect((text.match(/<svg\b/g) ?? []).length, path).toBe(allowed[path] ?? 0);
      expect(text, path).not.toMatch(/>\s*[?▾›]\s*</);
    }
  });
});
