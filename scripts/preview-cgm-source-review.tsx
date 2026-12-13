// Local-only visual fixtures. No production route and no personal browser data.
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "node:http";
import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { CgmSourceReview } from "../src/components/cgm-source-review";
import { createReport } from "../src/lib/report";
import type { CgmStored } from "../src/lib/cgm";

// TSX's standalone dev runner preserves classic JSX in imported repo files.
Object.assign(globalThis, { React });
const csv =
  "timestamp,glucose_mmol_l\n2026-11-01T01:30:00,6\n2026-11-01T01:35:00,8\n2026-11-01T01:30:00-05:00,7\n2026-11-01,6\nbad-time,not-a-number\n2026-11-01T02:10:00Z,99";
const source: CgmStored = JSON.parse(
  execFileSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "-e",
      `
const {parseCgmCsv,cgmImportData}=require('./src/lib/cgm.ts');const p=parseCgmCsv(JSON.parse(process.argv[1]));
if(!p.ok)throw Error(p.error);console.log(JSON.stringify(cgmImportData(p,'invented-source-review.csv','2026-12-13T00:00:00Z')));
`,
      JSON.stringify(csv),
    ],
    { encoding: "utf8", env: { ...process.env, TZ: "America/New_York" } },
  ),
);
const legacy = structuredClone(source);
delete legacy.timestampProvenance;
delete legacy.rowDiagnostics;
const inconsistent = structuredClone(source);
inconsistent.timestampProvenance!.counts.inputRecords++;
// Use an actual explicit-offset parse for the no-issues fixture.
const clean: CgmStored = JSON.parse(
  execFileSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "-e",
      `
const {parseCgmCsv,cgmImportData}=require('./src/lib/cgm.ts');const p=parseCgmCsv('timestamp,glucose_mmol_l\\n2026-12-01T00:00Z,6');console.log(JSON.stringify(cgmImportData(p,'invented-clean.csv','2026-12-13T00:00:00Z')));
`,
    ],
    { encoding: "utf8" },
  ),
);
const fixtures: Record<string, CgmStored | null> = {
  repeated: source,
  legacy,
  inconsistent,
  clear: clean,
  empty: null,
};
const css = readdirSync(".next/static/css")
  .filter((f) => f.endsWith(".css"))
  .map((f) => readFileSync(`.next/static/css/${f}`, "utf8"))
  .join("\n");
createServer((req, res) => {
  const key = req.url?.split("/")[1] || "repeated";
  if (key === "import") {
    res.writeHead(302, { Location: "http://127.0.0.1:3131/import" });
    res.end();
    return;
  }
  if (!Object.hasOwn(fixtures, key)) {
    res.writeHead(404);
    res.end("Unknown fixture");
    return;
  }
  const data = createReport(
    { cgm: fixtures[key], genome: null, bloodwork: null },
    "2026-12-13T00:00:00Z",
  ).cgm;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(
    `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Symphony AI · Invented source-review preview</title><style>${css}</style></head><body><main class="mx-auto max-w-6xl p-6"><p class="mb-4 text-caption text-copper-700">Symphony AI · Invented visual fixture · ${key}</p>${renderToStaticMarkup(<CgmSourceReview data={data} />)}</main></body></html>`,
  );
}).listen(3132, "127.0.0.1", () =>
  console.log(
    "Synthetic component previews: http://127.0.0.1:3132/repeated (also /legacy, /inconsistent, /clear, /empty)",
  ),
);
