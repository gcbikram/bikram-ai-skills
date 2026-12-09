'use strict';

// Builds docs/agentic-engineering.pptx. See README.md in this folder.
//
//   npm run deck            # writes ../agentic-engineering.pptx
//   node build-deck.js out.pptx
//
// Direction: an architect's drawing set. Warm drafting-paper neutrals, ink, fine hairlines
// and one reviewer's redline per slide on the thing that matters. No icons, no filled cards:
// structure comes from hairlines and type, and the only solid object on a light slide is the
// one that carries the idea (the installer, the agent step, the terminal).

const path = require('path');
const pptxgen = require('pptxgenjs');
const { applyTheme } = require('./theme');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'agentic-engineering.pptx'));

const HEX = {
  ink: '1F1B16', // primary text on paper
  secondary: '5E554A',
  muted: '7B7266',
  rule: 'D8D0C2', // hairlines on paper
  paper: 'F7F4EE', // light sheet
  sheet: 'FDFBF7',
  night: '161513', // dark sheet
  nightText: 'EFE9DE',
  nightSecondary: 'AAA398',
  redline: 'B8432A', // the reviewer's mark on paper
  redlineNight: 'E0664A', // the same mark on a dark sheet
};
const THEME = {
  name: 'Drawing Set',
  headFontFace: 'Cambria',
  bodyFontFace: 'Calibri',
  colors: {
    dk1: HEX.ink, lt1: HEX.sheet, dk2: HEX.secondary, lt2: HEX.paper,
    accent1: HEX.redline, accent2: HEX.muted, accent3: HEX.rule, accent4: HEX.night,
    accent5: HEX.nightSecondary, accent6: HEX.redlineNight, hlink: HEX.redline, folHlink: HEX.secondary,
  },
};

const pres = new pptxgen();
pres.layout = 'LAYOUT_16x9'; // 10 x 5.625 in
pres.title = 'Agentic engineering';
pres.author = 'Bikram GC';
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;
const INK = C.text1, SECONDARY = C.text2, PAPER = C.background2, REDLINE = C.accent1, MUTED = C.accent2,
  RULE = C.accent3, NIGHT = C.accent4, NIGHT_SECONDARY = C.accent5, REDLINE_NIGHT = C.accent6;
const NIGHT_TEXT = PAPER;
const MONO = 'Courier New';

// ---------------------------------------------------------------- layouts
const darkTitle = (y, h, size) => ({ name: 'title', type: 'title', x: 0.6, y, w: 8.4, h, fontSize: size, bold: false, color: NIGHT_TEXT, align: 'left', valign: 'bottom', margin: 0 });

pres.defineSlideMaster({
  title: 'TITLE_DARK',
  background: { color: NIGHT },
  objects: [
    { placeholder: { options: darkTitle(0.9, 1.9, 44), text: '' } },
    { placeholder: { options: { name: 'subtitle', type: 'body', x: 0.6, y: 3.1, w: 8.4, h: 0.9, fontSize: 20, color: NIGHT_SECONDARY, valign: 'top', margin: 0 }, text: '' } },
    { placeholder: { options: { name: 'meta', type: 'body', x: 0.6, y: 4.6, w: 8.4, h: 0.3, fontSize: 11, fontFace: MONO, color: NIGHT_SECONDARY, valign: 'top', margin: 0 }, text: '' } },
  ],
});
pres.defineSlideMaster({
  title: 'SECTION_DARK',
  background: { color: NIGHT },
  objects: [
    { placeholder: { options: { name: 'kicker', type: 'body', x: 0.6, y: 1.8, w: 8.4, h: 0.3, fontSize: 11, fontFace: MONO, color: NIGHT_SECONDARY, margin: 0 }, text: '' } },
    { placeholder: { options: { ...darkTitle(2.2, 0.85, 40), valign: 'top' }, text: '' } },
    { placeholder: { options: { name: 'lead', type: 'body', x: 0.6, y: 3.2, w: 8.4, h: 0.7, fontSize: 18, color: NIGHT_SECONDARY, valign: 'top', margin: 0 }, text: '' } },
  ],
});
pres.defineSlideMaster({
  title: 'CONTENT',
  background: { color: PAPER },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.5, y: 0.35, w: 9.0, h: 0.6, fontSize: 26, bold: false, color: INK, align: 'left', valign: 'bottom', margin: 0 }, text: '' } },
    // Title block: a hairline, the project on the left, the sheet number on the right.
    { line: { x: 0.5, y: 5.18, w: 9.0, h: 0, line: { color: RULE, width: 0.75 } } },
    { text: { text: 'Agentic Engineering  ·  bikram-ai-skills', options: { x: 0.5, y: 5.24, w: 6, h: 0.24, fontSize: 9, color: MUTED, valign: 'middle', margin: 0 } } },
    { text: { text: 'Sheet', options: { x: 8.4, y: 5.24, w: 0.62, h: 0.24, fontSize: 9, fontFace: MONO, color: MUTED, align: 'right', valign: 'middle', margin: 0 } } },
  ],
  slideNumber: { x: 9.06, y: 5.24, w: 0.44, h: 0.24, fontSize: 9, fontFace: MONO, color: MUTED, align: 'left', valign: 'middle', margin: 0 },
});

// ---------------------------------------------------------------- helpers
let seq = 0;
const id = (p) => `${p}-${++seq}`;

function text(slide, value, opts) {
  slide.addText(value, { isTextBox: true, margin: 0, valign: 'top', objectName: id('text'), ...opts });
}

function hline(slide, x, y, w, color = RULE, width = 0.75) {
  slide.addShape(pres.shapes.LINE, { x, y, w, h: 0, line: { color, width }, objectName: id('rule') });
}

function vline(slide, x, y, h, color = RULE, width = 0.75) {
  slide.addShape(pres.shapes.LINE, { x, y, w: 0, h, line: { color, width }, objectName: id('rule') });
}

/** The signature: one reviewer's redline per slide, under the thing that matters. */
function redline(slide, x, y, w, color = REDLINE) {
  slide.addShape(pres.shapes.LINE, { x, y, w, h: 0, line: { color, width: 2 }, objectName: id('redline') });
}

function arrow(slide, x, y, w, color = INK) {
  slide.addShape(pres.shapes.LINE, { x, y, w, h: 0, line: { color, width: 0.75, endArrowType: 'triangle' }, objectName: id('arrow') });
}

function outline(slide, x, y, w, h, color = INK) {
  slide.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: PAPER }, line: { color, width: 0.75 }, objectName: id('drawing-box') });
}

function solid(slide, x, y, w, h, color = NIGHT) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, fill: { color }, line: { type: 'none' }, rectRadius: 0.05, objectName: id('panel') });
}

function content(title, section) {
  const slide = pres.addSlide({ masterName: 'CONTENT', sectionTitle: section });
  slide.addText(title, { placeholder: 'title' });
  return slide;
}

/** A stack of rows: title on the left, text on the right, hairlines between. */
function schedule(slide, rows, { y = 1.4, rowH = 1.15, titleW = 3.1, titleSize = 19, bodySize = 14, mark } = {}) {
  for (const [i, [t, b]] of rows.entries()) {
    const top = y + i * rowH;
    if (i > 0) hline(slide, 0.5, top - 0.14, 9.0);
    text(slide, t, { x: 0.5, y: top, w: titleW, h: rowH - 0.3, fontSize: titleSize, color: INK, fontFace: '+mj-lt' });
    text(slide, b, { x: 0.5 + titleW + 0.4, y: top + 0.02, w: 9.0 - titleW - 0.4, h: rowH - 0.3, fontSize: bodySize, color: SECONDARY });
    if (mark === i) redline(slide, 0.5, top + titleSize / 72 + 0.12, markWidth(t, titleSize));
  }
}

/** Rough width of a single line of Cambria at a size, for placing the redline under it. */
function markWidth(value, size) {
  return Math.round(value.length * size * 0.0064 * 100) / 100;
}

const table = (slide, rows, opts) =>
  slide.addTable(rows, { x: 0.5, y: 1.3, w: 9.0, rowH: 0.46, fontSize: 13, valign: 'middle', margin: [0, 0.15, 0, 0.15], ...opts });
const ruleBelow = (pt = 0.75, color = HEX.rule) => [{ type: 'none' }, { type: 'none' }, { type: 'solid', pt, color }, { type: 'none' }];

// ---------------------------------------------------------------- slides
async function build() {
  const S1 = 'Why It Matters', S2 = 'Where It Is Heading', S3 = 'Inside This Library', S4 = 'Close';

  // 1. Title
  pres.addSection({ title: S1 });
  let s = pres.addSlide({ masterName: 'TITLE_DARK', sectionTitle: S1 });
  s.addText('Agentic Engineering', { placeholder: 'title' });
  s.addText('Agents write the code. Engineers own the plan, the design and the proof.', { placeholder: 'subtitle' });
  s.addText('Bikram GC  ·  bikram-ai-skills  ·  December 2026', { placeholder: 'meta' });
  redline(s, 0.6, 2.95, 5.6, REDLINE_NIGHT);
  s.addNotes("Agentic engineering means building production software with coding agents doing most of the implementation. The engineer stays accountable for the result. The deck covers why it matters, where it is heading and how the bikram-ai-skills library puts it into practice.");

  // 2. Short version: a contrast, then the conclusion
  s = content('The Short Version', S1);
  const twoLines = (a, b) => [{ text: a, options: { breakLine: true } }, { text: b }];
  text(s, twoLines('Vibe Coding', 'Builds Demos'), { x: 0.5, y: 1.35, w: 4.1, h: 0.85, fontSize: 22, color: SECONDARY, fontFace: '+mj-lt' });
  text(s, 'Prompts go in and code comes out unread. This suits prototypes, not systems that must last.', { x: 0.5, y: 2.4, w: 4.0, h: 0.8, fontSize: 14, color: SECONDARY });
  vline(s, 4.95, 1.4, 1.8);
  text(s, twoLines('Agentic Engineering', 'Builds Products'), { x: 5.4, y: 1.35, w: 4.1, h: 0.85, fontSize: 22, color: INK, fontFace: '+mj-lt' });
  redline(s, 5.4, 2.17, 2.35);
  text(s, 'Agents handle the implementation. Engineers own the architecture, quality and correctness.', { x: 5.4, y: 2.4, w: 4.0, h: 0.8, fontSize: 14, color: INK });
  hline(s, 0.5, 3.5, 9.0);
  text(s, 'This Library Makes It the Default', { x: 0.5, y: 3.75, w: 4.1, h: 0.45, fontSize: 20, color: INK, fontFace: '+mj-lt' });
  text(s, 'Plans, design rules, reviewers, proof checks and guard hooks install into any repository with one command.', { x: 5.4, y: 3.8, w: 4.0, h: 1.0, fontSize: 14, color: SECONDARY });
  s.addNotes("Vibe coding is the right tool for a weekend prototype or a throwaway script. The risk comes from using it for systems people depend on. Agentic engineering keeps the speed of agents and adds the discipline of engineering.");

  // 3. Why care: one statement, four reasons
  s = content('Why It Matters', S1);
  for (const [i, line] of ['Writing code', 'is cheap now.', 'Good code', 'still is not.'].entries()) {
    text(s, line, { x: 0.5, y: 2.0 + i * 0.5 + (i > 1 ? 0.14 : 0), w: 3.8, h: 0.5, fontSize: 28, color: INK, fontFace: '+mj-lt' });
  }
  redline(s, 0.5, 4.07, 2.3);
  const why = [
    ['Speed Is No Longer the Constraint', 'Agents produce in minutes what took days. Deciding what to build is the constraint now.'],
    ['Mistakes Scale Too', 'An agent repeats a bad pattern in every file it touches. One poor decision becomes many.'],
    ['Judgement Is the Product', 'Architecture, trade-offs and review are where engineers add value.'],
    ['Skipped Discipline Costs More Later', 'Unreviewed agent code becomes the next incident and the next rewrite.'],
  ];
  for (const [i, [t, b]] of why.entries()) {
    const y = 1.35 + i * 0.94;
    if (i > 0) hline(s, 4.6, y - 0.12, 4.9);
    text(s, t, { x: 4.6, y, w: 4.9, h: 0.3, fontSize: 16, color: INK });
    text(s, b, { x: 4.6, y: y + 0.32, w: 4.9, h: 0.48, fontSize: 13, color: SECONDARY });
  }
  s.addNotes("The economics have changed. Code is now almost free to produce, so the scarce resources are knowing what to build, good design and proof that it works. Agents also multiply mistakes, which makes discipline more important, not less.");

  // 4. Problem it solves
  s = content('The Problem It Solves', S1);
  const rows = [
    ['Starts from', 'A prompt', 'A one-page plan with acceptance checks'],
    ['Done when', 'It looks right', 'Tests and acceptance checks pass'],
    ['Review', 'Skipped', 'Every diff, like a teammate’s pull request'],
    ['Design', 'Whatever the model picked', 'Engineers own interfaces and boundaries'],
    ['Memory', 'Lost every session', 'Project memory and instructions in git'],
    ['Mistakes', 'Repeated', 'Fixed once, in the harness'],
  ];
  const head = (t, color) => ({ text: t, options: { color, fontFace: 'Cambria', fontSize: 16, border: ruleBelow(1, HEX.ink) } });
  table(s, [
    [head('', INK), head('Vibe Coding', SECONDARY), head('Agentic Engineering', INK)],
    ...rows.map(([a, b, c]) => [
      { text: a, options: { color: INK, border: ruleBelow() } },
      { text: b, options: { color: SECONDARY, border: ruleBelow() } },
      { text: c, options: { color: INK, border: ruleBelow() } },
    ]),
  ], { colW: [1.8, 3.0, 4.2], objectName: 'comparison-table' });
  redline(s, 5.45, 1.66, 2.15);
  s.addNotes("Each row pairs a failure mode of vibe coding with the practice that fixes it. Testing is the clearest dividing line: an agent is done when the tests and acceptance checks pass, not when the code looks right.");

  // 5. The loop, drawn: who owns each step, and the return path most teams skip
  s = content('The Agentic Engineering Loop', S1);
  const loop = [
    ['Plan', 'Goal, interface, acceptance checks'],
    ['Direct', 'Scoped task with context'],
    ['Agent loop', 'Edit, run, test, fix'],
    ['Verify', 'Prove each check'],
    ['Review', 'Read the diff'],
    ['Improve', 'Fix the harness'],
  ];
  const cx = (i) => 1.15 + i * 1.54;
  hline(s, cx(0), 2.27, cx(5) - cx(0), MUTED);
  const owner = (label, from, to) => {
    const x = cx(from) - 0.5, w = cx(to) - cx(from) + 1.0;
    hline(s, x, 1.62, w, MUTED);
    vline(s, x, 1.62, 0.1, MUTED);
    vline(s, x + w, 1.62, 0.1, MUTED);
    text(s, label, { x, y: 1.36, w, h: 0.22, fontSize: 10, fontFace: MONO, color: MUTED, align: 'center' });
  };
  owner('Engineer', 0, 1);
  owner('Agent', 2, 2);
  owner('Engineer', 3, 5);
  for (const [i, [t, b]] of loop.entries()) {
    const agent = i === 2;
    s.addShape(pres.shapes.OVAL, { x: cx(i) - 0.2, y: 2.07, w: 0.4, h: 0.4, fill: { color: agent ? INK : PAPER }, line: { color: INK, width: 0.75 }, objectName: id('step') });
    text(s, String(i + 1), { x: cx(i) - 0.2, y: 2.07, w: 0.4, h: 0.4, fontSize: 11, fontFace: MONO, color: agent ? PAPER : INK, align: 'center', valign: 'middle' });
    text(s, t, { x: cx(i) - 0.72, y: 2.62, w: 1.44, h: 0.32, fontSize: 15, color: INK, align: 'center', fontFace: '+mj-lt' });
    text(s, b, { x: cx(i) - 0.72, y: 2.96, w: 1.44, h: 0.6, fontSize: 12, color: SECONDARY, align: 'center' });
  }
  // The return path from step 6 to step 1, in redline.
  const yLow = 3.95;
  s.addShape(pres.shapes.LINE, { x: cx(5), y: 3.62, w: 0, h: yLow - 3.62, line: { color: REDLINE, width: 1.5 }, objectName: 'return-down' });
  s.addShape(pres.shapes.LINE, { x: cx(0), y: yLow, w: cx(5) - cx(0), h: 0, line: { color: REDLINE, width: 1.5 }, objectName: 'return-across' });
  s.addShape(pres.shapes.LINE, { x: cx(0), y: 3.62, w: 0, h: yLow - 3.62, flipV: true, line: { color: REDLINE, width: 1.5, endArrowType: 'triangle' }, objectName: 'return-up' });
  text(s, 'Lessons from step 6 become rules for step 1', { x: 2.0, y: yLow + 0.06, w: 6.0, h: 0.26, fontSize: 12, color: REDLINE, align: 'center' });
  text(s, 'The agent owns the inner loop. The engineer owns both ends of it.', { x: 0.5, y: 4.62, w: 9.0, h: 0.3, fontSize: 14, color: INK });
  s.addNotes("An agent runs tools in a loop to reach a goal. Step 3 is that loop. Steps 1, 4, 5 and 6 belong to the engineer. Step 6 is the one most teams skip. Models do not learn from their mistakes, but updated instructions and skills carry the lesson into every future run.");

  // 6. Practices: a numbered list in two columns
  s = content('Practices That Hold Up', S1);
  const practices = [
    ['Plan Before Prompting', 'A one-page plan with goal, interface and acceptance checks comes first.'],
    ['Tests Draw the Line', 'Tests are the clearest difference from vibe coding.'],
    ['Review Every Diff', 'Agent code gets the same review as a teammate’s pull request.'],
    ['Engineers Own Design', 'Agents implement. Engineers decide interfaces, boundaries and trade-offs.'],
    ['Small Commits, Real CI', 'Small green commits keep every agent mistake cheap to undo.'],
    ['Improve the Harness', 'Models do not learn from mistakes. Updated instructions and skills do.'],
  ];
  for (const [i, [t, b]] of practices.entries()) {
    const x = i < 3 ? 0.5 : 5.15, y = 1.35 + (i % 3) * 1.22;
    if (i % 3) hline(s, x, y - 0.14, 4.35);
    text(s, String(i + 1).padStart(2, '0'), { x, y: y + 0.05, w: 0.45, h: 0.25, fontSize: 11, fontFace: MONO, color: MUTED });
    text(s, t, { x: x + 0.55, y, w: 3.8, h: 0.34, fontSize: 17, color: INK, fontFace: '+mj-lt' });
    text(s, b, { x: x + 0.55, y: y + 0.4, w: 3.75, h: 0.6, fontSize: 13, color: SECONDARY });
    if (i === 0) redline(s, x + 0.55, y + 0.36, 2.15);
  }
  s.addNotes("These six practices recur across the main writing on agentic engineering (see References). A seventh sits behind them: start with the simplest approach that works and add agent autonomy only where it pays.");

  // 7. Divider
  pres.addSection({ title: S2 });
  s = pres.addSlide({ masterName: 'SECTION_DARK', sectionTitle: S2 });
  s.addText('Part 2', { placeholder: 'kicker' });
  s.addText('Where It Is Heading', { placeholder: 'title' });
  s.addText('The work moves up the stack, from typing code to deciding and proving.', { placeholder: 'lead' });
  s.addNotes("This part looks at the direction of travel and why the habits in the library are a sensible bet on it.");

  // 8. Timeline
  s = content('From Autocomplete to Agent Teams', S2);
  hline(s, 0.9, 2.55, 8.2, MUTED, 1);
  const stages = [
    ['Autocomplete', 'Suggests the next line'],
    ['Chat', 'Writes a function when asked'],
    ['Agents in a Loop', 'Plans, edits, runs tests and fixes'],
    ['Agent Teams', 'Parallel specialist agents with human review'],
  ];
  const sx = (i) => 1.6 + i * 2.27;
  for (const [i, [t, b]] of stages.entries()) {
    const now = i >= 2;
    s.addShape(pres.shapes.OVAL, { x: sx(i) - 0.14, y: 2.41, w: 0.28, h: 0.28, fill: { color: now ? INK : PAPER }, line: { color: now ? INK : MUTED, width: 1 }, objectName: id('stage') });
    text(s, t, { x: sx(i) - 1.05, y: 1.75, w: 2.1, h: 0.5, fontSize: 16, color: now ? INK : SECONDARY, align: 'center', valign: 'bottom', fontFace: '+mj-lt' });
    text(s, b, { x: sx(i) - 1.05, y: 2.9, w: 2.1, h: 0.7, fontSize: 13, color: SECONDARY, align: 'center' });
  }
  redline(s, sx(2) - 0.9, 1.6, sx(3) - sx(2) + 1.8);
  text(s, 'Current shift', { x: sx(2) - 0.9, y: 1.32, w: sx(3) - sx(2) + 1.8, h: 0.24, fontSize: 11, color: REDLINE, align: 'center' });
  hline(s, 0.5, 3.95, 9.0);
  text(s, 'Engineers move up the stack, from typing lines to specifying, reviewing and deciding.', { x: 0.5, y: 4.15, w: 9.0, h: 0.75, fontSize: 20, color: INK, fontFace: '+mj-lt' });
  s.addNotes("Most teams are moving from chat to agents in a loop. Agent tools already run subagents in parallel, which is the start of agent teams. At each stage the engineer writes less code and makes more decisions. The library targets the last two stages: plans, reviewers and verification make it possible to trust code nobody typed.");

  // 9. Three shifts: a schedule of rows
  s = content('Three Shifts to Plan For', S2);
  schedule(s, [
    ['Portable Harnesses', 'Instructions and skills are converging on shared formats such as AGENTS.md and SKILL.md. One source serves every agent.'],
    ['Proof Becomes the Bottleneck', 'With cheap code, evidence is the scarce resource: tests, acceptance checks and honest gaps.'],
    ['Engineers Build Harnesses', 'Teams encode standards, plans and lessons into agent context. Every run then starts smarter.'],
  ], { y: 1.45, rowH: 1.2, titleW: 3.6, mark: 1 });
  s.addNotes("Portable: several agent tools now read SKILL.md folders and AGENTS.md, so one source can serve all of them. Proof: the bottleneck moves from writing to verifying. Harness: an engineer's leverage is the context every agent run starts from, meaning instructions, skills, agents and memory.");

  // 10. Divider
  pres.addSection({ title: S3 });
  s = pres.addSlide({ masterName: 'SECTION_DARK', sectionTitle: S3 });
  s.addText('Part 3', { placeholder: 'kicker' });
  s.addText('Inside This Library', { placeholder: 'title' });
  s.addText('A harness that installs once and improves over time.', { placeholder: 'lead' });
  s.addNotes("This part covers what the library contains, how it installs and how each part maps to an agentic engineering practice.");

  // 11. Architecture, drawn as a drawing: outlined parts, one solid installer, labelled flows
  s = content('One Source, Five Agent Tools', S3);
  const sources = [
    ['13 skills', 'claude-skills/'],
    ['9 Copilot rules', 'copilot/.github/instructions/'],
    ['4 prompts', 'plan, verify, adr, deepen-module'],
    ['6 agents', 'plan, research, review, verify'],
    ['3 hooks', 'guard, session start, stop'],
  ];
  const tools = [
    ['Claude Code', 'skills, agents, commands, hooks'],
    ['GitHub Copilot', 'instructions, prompts, agents, hooks'],
    ['Codex', '.agents/skills, AGENTS.md, hooks'],
    ['Cursor', '.cursor/skills, .cursor/rules'],
    ['Gemini CLI', 'GEMINI.md'],
  ];
  const rowY = (i) => 1.4 + i * 0.72;
  text(s, 'Written once', { x: 0.5, y: 1.12, w: 2.6, h: 0.2, fontSize: 9, fontFace: MONO, color: MUTED });
  text(s, 'Native files per tool', { x: 6.75, y: 1.12, w: 2.6, h: 0.2, fontSize: 9, fontFace: MONO, color: MUTED });
  for (const [i, [t, b]] of sources.entries()) {
    outline(s, 0.5, rowY(i), 2.75, 0.6);
    text(s, t, { x: 0.62, y: rowY(i) + 0.07, w: 2.55, h: 0.25, fontSize: 13, color: INK });
    text(s, b, { x: 0.62, y: rowY(i) + 0.33, w: 2.6, h: 0.2, fontSize: 8.5, fontFace: MONO, color: SECONDARY });
    arrow(s, 3.25, rowY(i) + 0.3, 0.45);
  }
  solid(s, 3.7, 1.4, 2.6, 3.48);
  text(s, 'Installer', { x: 3.9, y: 1.6, w: 2.2, h: 0.4, fontSize: 20, color: NIGHT_TEXT, fontFace: '+mj-lt' });
  const steps = ['Packs from catalog.json', 'Detects the stack', 'Hash manifest', 'Managed blocks', 'Guard hooks'];
  for (const [i, t] of steps.entries()) {
    const y = 2.18 + i * 0.36;
    hline(s, 3.9, y, 2.2, SECONDARY, 0.5);
    text(s, t, { x: 3.9, y: y + 0.06, w: 2.2, h: 0.26, fontSize: 12, color: NIGHT_SECONDARY });
  }
  text(s, 'npx … install', { x: 3.9, y: 4.42, w: 2.2, h: 0.26, fontSize: 12, fontFace: MONO, color: REDLINE_NIGHT });
  for (const [i, [t, b]] of tools.entries()) {
    arrow(s, 6.3, rowY(i) + 0.3, 0.45);
    outline(s, 6.75, rowY(i), 2.75, 0.6);
    text(s, t, { x: 6.87, y: rowY(i) + 0.07, w: 2.55, h: 0.25, fontSize: 13, color: INK });
    text(s, b, { x: 6.87, y: rowY(i) + 0.33, w: 2.6, h: 0.2, fontSize: 8.5, fontFace: MONO, color: SECONDARY });
  }
  s.addNotes("Every piece of content is written once. The installer reads catalog.json, detects the stacks in the target repository and writes each tool's native files. It also installs three hooks for Claude Code, Copilot and Codex: a guard that blocks destructive commands, a session-start hook that loads project memory and a stop checkpoint that sends the agent back to verify. It records a hash for every file in .ai-skills.json. This lets updates skip edited files, and it only owns a marked block inside shared files such as CLAUDE.md and AGENTS.md.");

  // 12. Practice map
  s = content('Every Practice Has a Home', S3);
  const map = [
    ['Plan before prompting', 'plan-before-build skill, planner agent, /plan'],
    ['Tests and proof', 'verify-before-done skill, verifier agent, /verify, stop hook'],
    ['Guardrails', 'Guard, session-start and stop hooks for Claude Code, Copilot and Codex'],
    ['Review every diff', 'design-reviewer and ui-reviewer agents, /deepen-module'],
    ['Engineers own design', 'software-design-standards, architecture-decisions, architect, /adr'],
    ['Stack expertise', 'TypeScript, Next.js, Python, PowerShell, .NET, Rust, Terraform on Azure, Actions, UI'],
    ['Memory and learning', 'PROJECTMEMORY.MD per repository. One skill fix reaches every repository.'],
  ];
  const mapHead = (t) => ({ text: t, options: { color: INK, fontFace: 'Cambria', fontSize: 16, border: ruleBelow(1, HEX.ink) } });
  table(s, [
    [mapHead('Practice'), mapHead('Where It Lives')],
    ...map.map(([a, b]) => [
      { text: a, options: { color: INK, border: ruleBelow() } },
      { text: b, options: { color: SECONDARY, border: ruleBelow() } },
    ]),
  ], { colW: [2.6, 6.4], objectName: 'practice-map' });
  redline(s, 0.65, 3.03, 0.72);
  s.addNotes("Each practice from Part 1 maps to something that runs. The practices are not advice in a document. They are skills, agents and hooks that load into every session. The hooks are the part the agent cannot skip.");

  // 13. Hooks: the statement, the proof and the three hooks
  s = content('Rules the Agent Cannot Skip', S3);
  text(s, 'Skills are advice.', { x: 0.5, y: 1.3, w: 3.8, h: 0.42, fontSize: 24, color: INK, fontFace: '+mj-lt' });
  text(s, 'Hooks are enforced.', { x: 0.5, y: 1.72, w: 3.8, h: 0.42, fontSize: 24, color: INK, fontFace: '+mj-lt' });
  redline(s, 0.5, 2.18, 2.6);
  text(s, 'Code runs at fixed points in every session. The agent cannot ignore it or talk its way past it.', { x: 0.5, y: 2.38, w: 3.7, h: 0.6, fontSize: 13, color: SECONDARY });
  solid(s, 0.5, 3.15, 3.75, 1.78);
  text(s, [
    { text: '● Bash(git push --force origin main)', options: { color: NIGHT_TEXT, breakLine: true } },
    { text: '  └ PreToolUse hook denied this command', options: { color: REDLINE_NIGHT, breakLine: true } },
    { text: '    Blocked by bikram-ai-skills guard:', options: { color: NIGHT_SECONDARY, breakLine: true } },
    { text: '    Force push rewrites shared', options: { color: NIGHT_SECONDARY, breakLine: true } },
    { text: '    history. Use --force-with-lease on', options: { color: NIGHT_SECONDARY, breakLine: true } },
    { text: '    your own branch, and ask the user', options: { color: NIGHT_SECONDARY, breakLine: true } },
    { text: '    first.', options: { color: NIGHT_SECONDARY } },
  ], { x: 0.72, y: 3.3, w: 3.45, h: 1.48, fontSize: 10, fontFace: MONO, valign: 'middle' });
  const hookRows = [
    ['Guard', 'Blocks force push, --no-verify, broad deletes and terraform apply without a saved plan. Asks before destroy or reset.'],
    ['Session Start', 'Loads the plan and verify rules, recent plans and project memory into every session.'],
    ['Stop Checkpoint', 'Sends the agent back once to prove a large change against its acceptance checks.'],
  ];
  for (const [i, [t, b]] of hookRows.entries()) {
    const y = 1.35 + i * 1.0;
    if (i > 0) hline(s, 4.7, y - 0.14, 4.8);
    text(s, t, { x: 4.7, y, w: 4.8, h: 0.34, fontSize: 18, color: INK, fontFace: '+mj-lt' });
    text(s, b, { x: 4.7, y: y + 0.38, w: 4.8, h: 0.5, fontSize: 13, color: SECONDARY });
  }
  hline(s, 4.7, 4.36, 4.8);
  text(s, [
    { text: 'Claude Code     .claude/settings.json', options: { breakLine: true } },
    { text: 'GitHub Copilot  .github/hooks/ (CLI, VS Code, cloud)', options: { breakLine: true } },
    { text: 'OpenAI Codex    .codex/hooks.json' },
  ], { x: 4.7, y: 4.46, w: 4.8, h: 0.6, fontSize: 9.5, fontFace: MONO, color: SECONDARY });
  s.addNotes("Instructions and skills shape what the agent tends to do. Hooks decide what it can do. One Node script serves Claude Code, GitHub Copilot and OpenAI Codex, so the same rules hold in the terminal, in VS Code and in the Copilot cloud agent. The hook fails open: a bug in it cannot block the agent. When the guard blocks a command, the agent is told to ask the user rather than work around it.");

  // 14. Walkthrough: six columns, one feature from plan to harness
  s = content('A Feature, the Agentic Way', S3);
  const walk = [
    ['/plan', 'The planner writes the goal, interface and acceptance checks.'],
    ['Approval', 'Scope and design are agreed on one page before any code exists.'],
    ['Build', 'The agent works in small green steps, guided by the stack skill.'],
    ['Design Review', 'design-reviewer flags shallow modules and leaked decisions.'],
    ['/verify', 'The stop hook sends the agent back to prove each acceptance check.'],
    ['Teach the Harness', 'A wrong turn becomes a skill fix. One update reaches every repository.'],
  ];
  for (const [i, [t, b]] of walk.entries()) {
    const x = 0.5 + i * 1.53;
    if (i > 0) vline(s, x - 0.12, 1.4, 3.0);
    text(s, String(i + 1), { x, y: 1.35, w: 1.3, h: 0.55, fontSize: 30, color: MUTED, fontFace: '+mj-lt' });
    text(s, t, { x, y: 2.05, w: 1.34, h: 0.6, fontSize: 15, color: INK, fontFace: '+mj-lt' });
    text(s, b, { x, y: 2.75, w: 1.3, h: 1.9, fontSize: 12.5, color: SECONDARY });
    if (i === 1) redline(s, x, 2.4, 0.92);
  }
  s.addNotes("Approval is highlighted because it adds the most value for the least time: one page, before any code exists. /verify reports a non-trivial change without a plan as not ready, even when every test passes. The last step closes the loop: a fix made once in the library reaches every repository through an update.");

  // 15. Unique, how it thinks: four quadrants
  s = content('What Makes It Different: How It Thinks', S3);
  const think = [
    ['Deep Modules at the Root', 'Every skill hides complexity behind simple interfaces. Line-count rules are rejected on purpose.'],
    ['Disagreements, Not Dogma', 'Each skill states where experts disagree. This tells the agent when to push and when to let go.'],
    ['Replies That Carry Proof', 'Replies use Simplified Technical English: what was done, evidence that it worked and what comes next.'],
    ['No Plan, Not Done', 'A non-trivial change without acceptance checks is not ready, even when every test passes.'],
  ];
  hline(s, 0.5, 3.13, 9.0);
  vline(s, 5.0, 1.4, 3.5);
  for (const [i, [t, b]] of think.entries()) {
    const x = i % 2 ? 5.35 : 0.5, y = i < 2 ? 1.4 : 3.38;
    text(s, t, { x, y, w: 4.15, h: 0.36, fontSize: 18, color: INK, fontFace: '+mj-lt' });
    text(s, b, { x, y: y + 0.46, w: 4.0, h: 1.0, fontSize: 13.5, color: SECONDARY });
    if (i === 3) redline(s, x, y + 0.38, 1.75);
  }
  s.addNotes("Most public rule sets impose limits such as 'functions under 50 lines'. The library rejects them in favour of deep modules, which fits the goal of making complex systems simple to use. Every skill has a section on where practitioners disagree. Replies follow ASD-STE100 Simplified Technical English with a fixed three-part shape, and every claim that something works needs evidence.");

  // 16. Unique, how it ships: a schedule of rows
  s = content('What Makes It Different: How It Ships', S3);
  schedule(s, [
    ['One Source, Five Tools', 'Claude Code, GitHub Copilot, Codex, Cursor and Gemini CLI each receive their native format.'],
    ['Fits the Repository', 'The installer detects the stack and installs only what is used. An empty repository gets everything.'],
    ['Never Overwrites Edits', 'A hash manifest, managed blocks and merged settings protect edited files and settings.'],
    ['Honest About Azure', 'The rules state what only fails at apply and never guess versions. GitHub Enterprise OIDC is covered.'],
  ], { y: 1.4, rowH: 0.92, titleW: 3.0, titleSize: 17, bodySize: 13.5, mark: 0 });
  s.addNotes("The Terraform on Azure rules separate checks that run locally without credentials, checks that need a subscription and failures that only appear at apply, such as Azure Policy deny rules and RBAC on the deployment identity. The version policy reports major bumps, suggests minor ones and never upgrades silently. The GitHub Actions rules cover Enterprise Server and GHE.com hosts, allowed-actions policies and custom OIDC issuers.");

  // 17. Get started
  pres.addSection({ title: S4 });
  s = content('Getting Started', S4);
  solid(s, 0.5, 1.35, 5.2, 3.55);
  text(s, [
    { text: '# set up a repository', options: { color: NIGHT_SECONDARY, breakLine: true } },
    { text: 'npx github:gcbikram/bikram-ai-skills install', options: { color: NIGHT_TEXT, breakLine: true } },
    { text: ' ', options: { breakLine: true } },
    { text: '# preview what this repository gets', options: { color: NIGHT_SECONDARY, breakLine: true } },
    { text: 'npx github:gcbikram/bikram-ai-skills list', options: { color: NIGHT_TEXT, breakLine: true } },
    { text: ' ', options: { breakLine: true } },
    { text: '# pull the latest standards', options: { color: NIGHT_SECONDARY, breakLine: true } },
    { text: 'npx github:gcbikram/bikram-ai-skills update', options: { color: NIGHT_TEXT } },
  ], { x: 0.75, y: 1.5, w: 4.8, h: 3.25, fontSize: 11.5, fontFace: MONO, valign: 'middle' });
  const habits = [
    ['Start With /plan', 'One approved page before any code.'],
    ['Finish With /verify', 'Evidence for every acceptance check.'],
    ['Fix the Skill, Not Only the Code', 'One update then reaches every repository.'],
  ];
  for (const [i, [t, b]] of habits.entries()) {
    const y = 1.35 + i * 1.22;
    if (i > 0) hline(s, 6.1, y - 0.12, 3.4);
    text(s, String(i + 1).padStart(2, '0'), { x: 6.1, y, w: 0.5, h: 0.22, fontSize: 10, fontFace: MONO, color: MUTED });
    text(s, t, { x: 6.1, y: y + 0.22, w: 3.4, h: 0.56, fontSize: 17, color: INK, fontFace: '+mj-lt' });
    text(s, b, { x: 6.1, y: y + 0.6, w: 3.4, h: 0.3, fontSize: 13, color: SECONDARY });
    if (i === 0) redline(s, 6.1, y + 0.53, 1.65);
  }
  s.addNotes("The github: form works once the repository is pushed. After npm publish, npx bikram-ai-skills install works too. Committing .ai-skills.json lets every team member run update and get the same set-up. The hooks come with it, so the guard and the stop checkpoint apply to everyone on the team.");

  // 18. Closing
  s = pres.addSlide({ masterName: 'TITLE_DARK', sectionTitle: S4 });
  s.addText([{ text: 'Code Is Cheap.', options: { breakLine: true } }, { text: 'Judgement Is Not.' }], { placeholder: 'title' });
  s.addText('Plan it. Let agents build it. Prove it.', { placeholder: 'subtitle' });
  s.addText('github.com/gcbikram/bikram-ai-skills', { placeholder: 'meta' });
  redline(s, 0.6, 2.95, 4.55, REDLINE_NIGHT);
  s.addNotes("Agents make code cheap, so the engineer's value lies in the plan, the design and the proof. The library makes those the default in every repository and every agent tool. It stays extensible: one skill, one pack or one harness at a time.");

  // 19. Sources
  s = content('References', S4);
  const src = [
    ['Simon Willison, Agentic Engineering Patterns, 2026', 'simonwillison.net/guides/agentic-engineering-patterns'],
    ['Addy Osmani, Agentic Engineering, February 2026', 'addyosmani.com/blog/agentic-engineering'],
    ['Anthropic, Building Effective Agents', 'anthropic.com/engineering/building-effective-agents'],
    ['IBM, What Is Agentic Engineering?', 'ibm.com/think/topics/agentic-engineering'],
    ['John Ousterhout, A Philosophy of Software Design, 2nd edition', 'Deep modules and design red flags'],
    ['affaan-m/ECC, MIT licence', 'github.com/affaan-m/ECC, adapted in parts of the library'],
  ];
  for (const [i, [t, b]] of src.entries()) {
    const y = 1.3 + i * 0.62;
    if (i > 0) hline(s, 0.5, y - 0.08, 9.0);
    text(s, t, { x: 0.5, y, w: 9.0, h: 0.28, fontSize: 14, color: INK });
    text(s, b, { x: 0.5, y: y + 0.28, w: 9.0, h: 0.24, fontSize: 10, fontFace: MONO, color: SECONDARY });
  }
  s.addNotes("The definitions and practices in this deck draw on these references.");

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log('wrote', OUT);
}

build().catch((e) => { console.error(e); process.exit(1); });
