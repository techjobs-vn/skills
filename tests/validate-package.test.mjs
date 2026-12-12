import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

// Each case builds a throwaway package in a temp directory and runs the validator against it with
// --root, so the tests never read or write plugins/ in the repository.
const REPO = fileURLToPath(new URL("..", import.meta.url));
const SCRIPT = path.join(REPO, "scripts/validate-package.mjs");
const SHARED_RULES = readFileSync(path.join(REPO, "scripts/shared-rules.md"), "utf8").trimEnd();

const DOCUMENTED_TOOLS = [
  "search_jobs", "get_job", "save_profile", "list_saved", "evaluate_job", "save_evaluation", "get_evaluation",
  "tailor_cv", "get_cv", "save_cv", "referral_contact", "draft_message", "log_application", "list_applications",
  "update_application", "log_interview", "save_interview_retro", "get_story", "save_story", "gross_net",
  "weekly_summary", "search_companies", "get_company", "list_preferences", "save_preferences", "delete_account",
].map((word) => word);

const BLOCK = `<!-- shared-rules:start -->\n${SHARED_RULES}\n<!-- shared-rules:end -->`;

const DESCRIPTION =
  "Tìm việc IT ở Việt Nam: lọc job, đánh giá JD theo CV và lưu lại đánh giá, theo dõi đơn ứng tuyển.";

function skillMd(body) {
  return `---\nname: vn-job-search\ndescription: ${DESCRIPTION}\n---\n\n${body.trim()}\n${BLOCK}\n`;
}

const SEARCH_BODY = `# Vietnam tech job search

A **preference** is anything softer than a must-have.

Read [evaluate](references/evaluate.md) and [review](references/review.md) before scoring a job.`;

/** Body lines of a skillMd() file: the four frontmatter lines and the final newline are not body lines. */
const bodyLinesOf = (text) => text.replace(/\n$/, "").split("\n").length - 4;

/** A SKILL.md whose body is exactly `lines` real lines, padded with filler after the router text. */
function skillMdOfBodyLength(lines) {
  const filler = (count) => Array.from({ length: count }, (_, index) => `- step ${index + 1}`).join("\n");
  // The filler follows a blank line, so it adds one line more than the filler lines it holds.
  const text = skillMd(`${SEARCH_BODY}\n\n${filler(lines - bodyLinesOf(skillMd(SEARCH_BODY)) - 1)}`);
  assert.equal(bodyLinesOf(text), lines);
  return text;
}

const BASE_FILES = {
  "scripts/shared-rules.md": `${SHARED_RULES}\n`,
  "plugins/techjobs/.claude-plugin/plugin.json": JSON.stringify({ name: "techjobs", version: "1.2.3" }, null, 2),
  "plugins/techjobs/.claude-plugin/icon.png": "",
  "plugins/techjobs/assets/logo.png": "",
  "plugins/techjobs/.antigravity-plugin/plugin.json": JSON.stringify(
    {
      name: "techjobs",
      displayName: "TechJobs.vn",
      version: "1.2.3",
      description: "Tech jobs in Vietnam on techjobs.vn data.",
      logo: "assets/logo.png",
      suggestedPrompts: ["Find backend jobs in Ho Chi Minh City"],
      author: { name: "TechJobs.vn" },
    },
    null,
    2,
  ),
  "plugins/techjobs/.mcp.json": JSON.stringify({
    mcpServers: { techjobs: { type: "http", url: "https://techjobs.vn/mcp?utm_source=skills" } },
  }),
  "plugins/techjobs/mcp_config.json": JSON.stringify({
    mcpServers: { techjobs: { serverUrl: "https://techjobs.vn/mcp" } },
  }),
  "plugins/techjobs/skills/techjobs/SKILL.md": [
    "---",
    "name: techjobs",
    "description: Fixture mirror of https://techjobs.vn/SKILL.md.",
    "---",
    "",
    "# techjobs.vn tools",
    "",
    ...DOCUMENTED_TOOLS.map((tool) => `- \`${tool}\``),
    "",
  ].join("\n"),
  "plugins/techjobs/skills/vn-job-search/SKILL.md": skillMd(SEARCH_BODY),
  "plugins/techjobs/skills/vn-job-search/references/evaluate.md":
    "# Evaluate\n\nAn inferred requirement is never a must-have, and a job with no stated salary never breaks a salary floor.\n",
  "plugins/techjobs/skills/vn-job-search/references/review.md":
    '# Review\n\nWhen you report on a search, do not recompute, adjust or "improve" any rate the server saved.\n',
  ".claude-plugin/marketplace.json": JSON.stringify({
    name: "techjobs",
    plugins: [{ name: "techjobs", source: "./plugins/techjobs" }],
  }),
  ".cursor-plugin/plugin.json": JSON.stringify({
    name: "techjobs",
    version: "1.2.3",
    logo: "plugins/techjobs/assets/logo.png",
    skills: "plugins/techjobs/skills/",
    mcpServers: "plugins/techjobs/.mcp.json",
  }),
};

const tempRoots = [];

function writeFile(root, relative, content) {
  const file = path.join(root, relative);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

/** Builds a temporary package; `changes` maps a relative path to new content (or null to delete it). */
function makePackage(changes = {}) {
  const root = mkdtempSync(path.join(tmpdir(), "validate-package-"));
  tempRoots.push(root);
  const files = { ...BASE_FILES, ...changes };
  for (const [relative, content] of Object.entries(files)) {
    if (content === null) continue;
    writeFile(root, relative, content);
  }
  return root;
}

function run(root, ...args) {
  const result = spawnSync(process.execPath, [SCRIPT, "--root", root, ...args], { encoding: "utf8" });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

function readPackage(root, relative) {
  return readFileSync(path.join(root, relative), "utf8");
}

after(() => {
  for (const root of tempRoots) rmSync(root, { recursive: true, force: true });
});

describe("scripts/validate-package.mjs", () => {
  it("passes a well-formed package", () => {
    const { status, stdout, stderr } = run(makePackage());
    assert.equal(stderr, "");
    assert.equal(status, 0);
    assert.match(stdout, /^OK: 2 skills \(techjobs, vn-job-search\), 26 documented tools/);
    assert.match(stdout, /manifests v1\.2\.3\./);
  });

  it("fails when a vn-* skill names a tool the mirror does not document", () => {
    const root = makePackage({
      "plugins/techjobs/skills/vn-job-search/SKILL.md": skillMd(`${SEARCH_BODY}\n\nCall \`mystery_tool\` to filter.`),
    });
    const { status, stderr } = run(root);
    assert.equal(status, 1);
    assert.match(stderr, /skills\/vn-job-search\/SKILL\.md: names "mystery_tool", which techjobs\.vn does not document as a tool/);
  });

  it("accepts a snake_case word listed in NOT_TOOLS", () => {
    const root = makePackage({
      "plugins/techjobs/skills/vn-job-search/SKILL.md": skillMd(
        `${SEARCH_BODY}\n\nKeep the \`job_id\` and the user's \`salary_floor\` from the saved profile.`,
      ),
    });
    const { status, stderr } = run(root);
    assert.equal(status, 0, stderr);
  });

  it("only flags the undocumented word when a NOT_TOOLS word is in the same file", () => {
    const root = makePackage({
      "plugins/techjobs/skills/vn-job-search/references/evaluate.md":
        "# Evaluate\n\nAn inferred requirement is never a must-have, and a job with no stated salary never breaks a salary floor.\n\nSave `job_id` and `invented_tool`.\n",
    });
    const { status, stderr } = run(root);
    assert.equal(status, 1);
    assert.match(stderr, /names "invented_tool"/);
    assert.doesNotMatch(stderr, /names "job_id"/);
  });

  it("fails when a required phrase is missing", () => {
    const root = makePackage({
      "plugins/techjobs/skills/vn-job-search/SKILL.md": skillMd(
        "# Vietnam tech job search\n\nRead [evaluate](references/evaluate.md) and [review](references/review.md).",
      ),
    });
    const { status, stderr } = run(root);
    assert.equal(status, 1);
    assert.match(stderr, /skills\/vn-job-search\/SKILL\.md: must keep \/A \\\*\\\*preference\\\*\\\* is anything softer\//);
  });

  it("fails when the shared-rules block drifts, and --fix rewrites it", () => {
    const drifted = skillMd(SEARCH_BODY).replace(
      "- Share the techjobs.vn link of every job you mention.",
      "- Share the techjobs.vn link when convenient.",
    );
    const root = makePackage({ "plugins/techjobs/skills/vn-job-search/SKILL.md": drifted });

    const before = run(root);
    assert.equal(before.status, 1);
    assert.match(
      before.stderr,
      /skills\/vn-job-search\/SKILL\.md: shared-rules block differs from scripts\/shared-rules\.md \(run with --fix\)/,
    );

    const fixed = run(root, "--fix");
    assert.equal(fixed.status, 0, fixed.stderr);
    assert.match(fixed.stdout, /^fixed: skills\/vn-job-search\/SKILL\.md shared rules$/m);

    const repaired = readPackage(root, "plugins/techjobs/skills/vn-job-search/SKILL.md");
    assert.ok(repaired.includes(`<!-- shared-rules:start -->\n${SHARED_RULES}\n<!-- shared-rules:end -->`));

    const afterRun = run(root);
    assert.equal(afterRun.status, 0, afterRun.stderr);
  });

  it("fails when the three plugin manifests disagree on the version", () => {
    const root = makePackage({
      ".cursor-plugin/plugin.json": JSON.stringify({
        name: "techjobs",
        version: "9.9.9",
        logo: "plugins/techjobs/assets/logo.png",
        skills: "plugins/techjobs/skills/",
        mcpServers: "plugins/techjobs/.mcp.json",
      }),
    });
    const { status, stderr } = run(root);
    assert.equal(status, 1);
    assert.match(stderr, /versions differ: Claude 1\.2\.3, Cursor 9\.9\.9, Antigravity 1\.2\.3/);
  });

  it("fails when a skill links a reference that does not exist", () => {
    const root = makePackage({
      "plugins/techjobs/skills/vn-job-search/SKILL.md": skillMd(
        `${SEARCH_BODY}\n\nAlso read [profile](references/missing.md).`,
      ),
    });
    const { status, stderr } = run(root);
    assert.equal(status, 1);
    assert.match(stderr, /skills\/vn-job-search\/SKILL\.md: missing link target references\/missing\.md/);
  });

  // MAX_BODY_LINES is 200: the trailing newline of the body does not count, so 200 lines pass.
  it("passes, without a warning, when a SKILL.md body is exactly 200 lines", () => {
    const root = makePackage({
      "plugins/techjobs/skills/vn-job-search/SKILL.md": skillMdOfBodyLength(200),
    });
    const { status, stdout, stderr } = run(root);
    assert.equal(status, 0, stderr);
    assert.equal(stderr, "");
    assert.match(stdout, /^OK: 2 skills/);
  });

  it("fails when a SKILL.md body is 201 lines", () => {
    const root = makePackage({
      "plugins/techjobs/skills/vn-job-search/SKILL.md": skillMdOfBodyLength(201),
    });
    const { status, stderr } = run(root);
    assert.equal(status, 1);
    assert.match(
      stderr,
      /^error: skills\/vn-job-search\/SKILL\.md: body is 201 lines \(max 200\); move detail to references\/$/m,
    );
  });

  it("fails when a SKILL.md body is 210 lines", () => {
    const root = makePackage({
      "plugins/techjobs/skills/vn-job-search/SKILL.md": skillMdOfBodyLength(210),
    });
    const { status, stderr } = run(root);
    assert.equal(status, 1);
    assert.match(
      stderr,
      /^error: skills\/vn-job-search\/SKILL\.md: body is 210 lines \(max 200\); move detail to references\/$/m,
    );
  });
});
