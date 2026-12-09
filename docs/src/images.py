"""Builds the README pictures in docs/images/.

- Slide pictures: renders docs/agentic-engineering.pptx with LibreOffice, then exports the
  chosen slides as PNG at 144 dpi with the footer cropped off.
- Terminal pictures: writes install.svg and guard.svg from the text below. Keep install.svg in
  step with the real output of "npx bikram-ai-skills install".

    python images.py              # both
    python images.py --svg-only   # only the SVGs (no LibreOffice needed)
"""
import html
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
DECK = HERE.parent / "agentic-engineering.pptx"
OUT = HERE.parent / "images"

# Slide number (1-based) -> file name. Update the numbers when slides move.
SLIDES = {
    2: "short-version",
    5: "agentic-loop",
    11: "one-source-five-tools",
    12: "practice-map",
    13: "hooks",
    14: "feature-walkthrough",
}
CROP_BELOW_INCHES = 5.12  # the footer starts at 5.2 in on a 5.625 in slide

# ---------------------------------------------------------------------------------------------
# Slide pictures


def find_soffice():
    for candidate in ("soffice", "libreoffice"):
        if shutil.which(candidate):
            return shutil.which(candidate)
    for path in (
        r"C:\Program Files\LibreOffice\program\soffice.exe",
        "/Applications/LibreOffice.app/Contents/MacOS/soffice",
    ):
        if Path(path).exists():
            return path
    sys.exit("LibreOffice not found. Install it, or run with --svg-only.")


def slide_pictures():
    import pymupdf

    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(
            [find_soffice(), "--headless", "--convert-to", "pdf", "--outdir", tmp, str(DECK)],
            check=True,
            stdout=subprocess.DEVNULL,
            timeout=300,
        )
        pdf = pymupdf.open(Path(tmp) / f"{DECK.stem}.pdf")
        for number, name in SLIDES.items():
            page = pdf[number - 1]
            clip = pymupdf.Rect(0, 0, page.rect.width, CROP_BELOW_INCHES * 72)
            page.get_pixmap(dpi=144, clip=clip).save(OUT / f"{name}.png")
            print(f"wrote images/{name}.png")
        pdf.close()


# ---------------------------------------------------------------------------------------------
# Terminal pictures

# The deck's dark sheet: warm night, paper-coloured text and the redline as the only accent.
BG, BAR, FG, DIM = "#161513", "#1F1D1A", "#EFE9DE", "#AAA398"
REDLINE, GOOD = "#E0664A", "#8FBF8F"
BOLD = ' font-weight="bold"'


def terminal_svg(name, title, lines, width=880):
    line_height, top = 21, 52
    height = top + len(lines) * line_height + 22
    out = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" aria-label="{html.escape(title)}">',
        f"<title>{html.escape(title)}</title>",
        f'<rect width="{width}" height="{height}" rx="12" fill="{BG}"/>',
        f'<path d="M12 0h{width - 24}a12 12 0 0 1 12 12v22H0V12A12 12 0 0 1 12 0z" fill="{BAR}"/>',
    ]
    out.append(
        f'<text x="{width / 2}" y="22" fill="{DIM}" font-family="Calibri, Segoe UI, Helvetica, Arial, sans-serif" '
        f'font-size="13" text-anchor="middle">{html.escape(title)}</text>'
    )
    out.append('<g font-family="Cascadia Code, Consolas, Menlo, monospace" font-size="14" xml:space="preserve">')
    for i, segments in enumerate(lines):
        spans = "".join(
            f'<tspan fill="{colour}"{BOLD if bold else ""}>{html.escape(text)}</tspan>' for text, colour, bold in segments
        )
        out.append(f'<text x="22" y="{top + i * line_height + 6}">{spans}</text>')
    out.append("</g></svg>")
    (OUT / name).write_text("\n".join(out) + "\n", encoding="utf-8", newline="\n")
    print(f"wrote images/{name}")


def t(text, colour=FG, bold=False):
    return (text, colour, bold)


INSTALL = [
    [t("$ ", REDLINE, True), t("npx github:gcbikram/bikram-ai-skills install")],
    [t("Harnesses: ", DIM), t("claude, copilot, codex")],
    [t("Packs: ", DIM), t("core, typescript, terraform-azure "), t("(detected: typescript, terraform-azure)", DIM)],
    [t("Hooks: ", DIM), t("on", GOOD, True)],
    [t("Wrote (47)", FG, True)],
    [t("  .claude/skills/plan-before-build/SKILL.md")],
    [t("  .claude/agents/researcher.md")],
    [t("  .claude/settings.json", REDLINE), t("                    hooks merged into your settings", DIM)],
    [t("  .github/instructions/terraform-azure.instructions.md")],
    [t("  .github/prompts/verify.prompt.md")],
    [t("  .github/hooks/bikram-ai-skills.json", REDLINE), t("      Copilot CLI, VS Code, cloud agent", DIM)],
    [t("  .ai-skills/hooks/hook.cjs", REDLINE)],
    [t("  AGENTS.md  CLAUDE.md  .github/copilot-instructions.md"), t("  managed blocks", DIM)],
    [t("  ...", DIM)],
    [t("Created project memory", FG, True)],
    [t("  .github/RepoMemory/PROJECTMEMORY.MD")],
    [t("Not supported", FG, True)],
    [t("  OpenAI Codex: no agents, prompts, hooks (no matching repo-level surface)", DIM)],
    [t("Unchanged: 0")],
]

# The deny message is the guard's real output. The agent's reply is an example.
GUARD = [
    [t("> ", REDLINE, True), t("Force push my branch to main")],
    [t("")],
    [t("● ", DIM), t("Bash", FG, True), t("(git push --force origin main)")],
    [t("  ⎿ ", DIM), t("PreToolUse hook denied this command", REDLINE, True)],
    [t("    Blocked by bikram-ai-skills guard: Force push rewrites shared")],
    [t("    history. Use --force-with-lease on your own branch, and ask the")],
    [t("    user first.")],
    [t("")],
    [t("● ", DIM), t("The guard hook blocked the force push. I have not tried to get")],
    [t("  around it. If you want it, I can run ")],
    [t("  git push --force-with-lease origin main", FG, True), t(" once you confirm.")],
]


def main():
    OUT.mkdir(exist_ok=True)
    terminal_svg("install.svg", "npx bikram-ai-skills install", INSTALL)
    terminal_svg("guard.svg", "Guard hook in a Claude Code session", GUARD)
    if "--svg-only" not in sys.argv:
        slide_pictures()


if __name__ == "__main__":
    main()
