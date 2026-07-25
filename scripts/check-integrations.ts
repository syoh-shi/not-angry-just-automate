import { optionalEnv } from "../lib/env";

interface ToolCheck {
  tool: string;
  configured: boolean;
  missing: string[];
}

function check(tool: string, requiredVars: string[]): ToolCheck {
  const missing = requiredVars.filter((v) => !optionalEnv(v));
  return { tool, configured: missing.length === 0, missing };
}

const checks: ToolCheck[] = [
  check("openai-realtime", ["OPENAI_API_KEY"]),
  check("aiand", ["AIAND_API_KEY"]),
  check("gmi", ["GMI_API_KEY"]),
  check("qwen", ["QWEN_API_KEY", "QWEN_BASE_URL"]),
  check("nosana", ["NOSANA_ENDPOINT"]),
  check("daytona", ["DAYTONA_API_KEY"]),
];

console.log(JSON.stringify(checks, null, 2));

const unconfigured = checks.filter((c) => !c.configured);
if (unconfigured.length > 0) {
  console.error(`${unconfigured.length} tool(s) not configured: ${unconfigured.map((c) => c.tool).join(", ")}`);
  process.exit(1);
}
