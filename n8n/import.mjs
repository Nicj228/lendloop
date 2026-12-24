#!/usr/bin/env node
/**
 * Loads the LendLoop workflows and credentials into n8n and publishes them.
 * Runs in the `n8n-import` container, or on the host for an n8n without Docker.
 * Safe to run again: ids are fixed, so everything is overwritten in place.
 *
 * Secrets come from the environment. n8n's import reads files only, so they pass
 * through a private temporary directory that is always deleted.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run "npm run setup" first.`);
  return value;
};

const convexSiteUrl = required("CONVEX_SITE_URL");
const credentials = [
  {
    id: "lendloopFromConv",
    name: "LendLoop: verify requests from Convex",
    type: "crypto",
    data: { hmacSecret: required("CONVEX_TO_N8N_SECRET") },
  },
  {
    id: "lendloopToConvex",
    name: "LendLoop: sign requests to Convex",
    type: "crypto",
    data: { hmacSecret: required("N8N_TO_CONVEX_SECRET") },
  },
  {
    id: "lendloopSmtpMail",
    name: "LendLoop: SMTP",
    type: "smtp",
    data: {
      host: process.env.SMTP_HOST ?? "127.0.0.1",
      port: Number(process.env.SMTP_PORT ?? 1025),
      user: process.env.SMTP_USER ?? "",
      password: process.env.SMTP_PASSWORD ?? "",
      secure: process.env.SMTP_SECURE === "true",
    },
  },
];

/** The exported JSON has a default Convex URL; use this environment's instead. */
function withConvexUrl(workflow) {
  for (const { name, parameters } of workflow.nodes) {
    if (name === "Settings") parameters.assignments.assignments[0].value = convexSiteUrl;
  }
  return workflow;
}

const n8n = (...args) => execFileSync("n8n", args, { stdio: "inherit" });

const source = join(import.meta.dirname, "workflows");
const workflows = readdirSync(source)
  .filter((file) => file.endsWith(".json"))
  .map((file) => withConvexUrl(JSON.parse(readFileSync(join(source, file), "utf8"))));

const staging = mkdtempSync(join(tmpdir(), "lendloop-"));
try {
  const credentialsFile = join(staging, "credentials.json");
  writeFileSync(credentialsFile, JSON.stringify(credentials), { mode: 0o600 });
  n8n("import:credentials", `--input=${credentialsFile}`);

  const workflowsFile = join(staging, "workflows.json");
  writeFileSync(workflowsFile, JSON.stringify(workflows));
  n8n("import:workflow", `--input=${workflowsFile}`);
} finally {
  rmSync(staging, { recursive: true, force: true });
}
for (const { id } of workflows) n8n("publish:workflow", `--id=${id}`);
