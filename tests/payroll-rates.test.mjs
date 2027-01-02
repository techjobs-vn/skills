import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { AS_OF, RATES, VERIFIED_ON } from "../tools/gross-net.mjs";

const MD_PATH = fileURLToPath(
  new URL("../plugins/techjobs/skills/vn-offer-check/references/vn-payroll.md", import.meta.url),
);
const md = readFileSync(MD_PATH, "utf8");

const vnd = (text) => Number(text.replaceAll(",", ""));
const million = (text) => Number(text) * 1_000_000;
const match = (pattern, label) => {
  const m = md.match(pattern);
  assert.ok(m, `vn-payroll.md no longer states ${label}`);
  return m;
};

describe("tools/gross-net.mjs stays in step with vn-payroll.md", () => {
  it("matches the effective and checked dates", () => {
    assert.equal(AS_OF, match(/effective from (\d{4}-\d{2}-\d{2})/, "the effective date")[1]);
    assert.equal(VERIFIED_ON, match(/Rates checked (\d{4}-\d{2}-\d{2})/, "the checked date")[1]);
  });

  it("matches deductions and PIT brackets", () => {
    const [, personal, dependent] = match(
      /Deductions: ([\d,]+)\/month for the taxpayer, ([\d,]+)\/month per registered dependent/,
      "the monthly deductions",
    );
    assert.equal(RATES.personalDeduction, vnd(personal));
    assert.equal(RATES.dependentDeduction, vnd(dependent));

    const section = md.slice(
      md.indexOf("## Personal income tax on salary"),
      md.indexOf("## Compulsory insurance, employee share"),
    );
    const rows = [...section.matchAll(/^\s*\|\s*([^|]+?)\s*\|\s*([\d.]+)%\s*\|\s*$/gm)].map(([, range, rate]) => {
      let lower;
      let upper;
      if (range.startsWith("up to ")) {
        lower = 0;
        upper = million(range.slice("up to ".length, -" million".length));
      } else if (range.startsWith("above ")) {
        lower = million(range.slice("above ".length, -" million".length));
        upper = Infinity;
      } else {
        const bounds = range.match(/^([\d.]+)–([\d.]+) million$/);
        assert.ok(bounds, `unrecognized bracket row: ${range}`);
        lower = million(bounds[1]);
        upper = million(bounds[2]);
      }
      return { lower, upper, rate: Number(rate) / 100 };
    });
    assert.ok(rows.length > 0, "vn-payroll.md lists no PIT brackets");
    assert.deepEqual(
      RATES.brackets,
      rows.map(({ upper, rate }) => [upper, rate]),
    );
    let previousUpper = 0;
    for (const { lower, upper } of rows) {
      assert.equal(lower, previousUpper, `bracket ${lower}–${upper} does not start at the previous upper bound ${previousUpper}`);
      previousUpper = upper;
    }
  });

  it("matches insurance shares, caps and regional minimum wages", () => {
    const [, social, health, unemployment] = match(
      /Social insurance ([\d.]+)%, health insurance ([\d.]+)%, unemployment insurance ([\d.]+)%/,
      "the employee insurance shares",
    );
    assert.equal(RATES.socialInsurance, Number(social) / 100);
    assert.equal(RATES.healthInsurance, Number(health) / 100);
    assert.equal(RATES.unemploymentInsurance, Number(unemployment) / 100);

    const [, socialHealthMonths, cap, reference] = match(
      /social \+ health: (\d+) × reference salary = ([\d,]+) \(reference salary ([\d,]+)/,
      "the social and health cap",
    );
    assert.equal(RATES.capMonths.socialHealth, Number(socialHealthMonths));
    assert.equal(RATES.referenceSalary, vnd(reference));
    assert.equal(RATES.capMonths.socialHealth * RATES.referenceSalary, vnd(cap));

    const [, unemploymentMonths] = match(
      /unemployment: (\d+) × regional minimum wage/,
      "the unemployment cap",
    );
    assert.equal(RATES.capMonths.unemployment, Number(unemploymentMonths));

    const [, r1, r2, r3, r4] = match(
      /region I ([\d,]+); II ([\d,]+); III ([\d,]+); IV ([\d,]+)/,
      "the regional minimum wages",
    );
    assert.deepEqual(RATES.regionalMinWage, { 1: vnd(r1), 2: vnd(r2), 3: vnd(r3), 4: vnd(r4) });
  });
});
