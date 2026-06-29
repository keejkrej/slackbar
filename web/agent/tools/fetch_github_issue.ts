import { defineTool } from "eve/tools";
import { z } from "zod";

// Fetch a GitHub issue's title/body/labels so eve can implement from it.
// Uses the public REST API; set GITHUB_TOKEN for private repos / higher limits.
const ISSUE_RE = /github\.com\/([^/]+)\/([^/]+)\/issues\/(\d+)/;

export default defineTool({
  description: "Fetch a GitHub issue (title, body, labels) by URL so it can be implemented.",
  inputSchema: z.object({
    url: z.string().describe("Full GitHub issue URL, e.g. https://github.com/owner/repo/issues/42"),
  }),
  async execute({ url }) {
    const m = ISSUE_RE.exec(url);
    if (!m) throw new Error(`Not a GitHub issue URL: ${url}`);
    const [, owner, repo, number] = m;
    const headers: Record<string, string> = {
      accept: "application/vnd.github+json",
      "user-agent": "slackbar-eve-agent",
    };
    if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/issues/${number}`, { headers });
    if (!res.ok) throw new Error(`GitHub API ${res.status} for ${url}`);
    const data = (await res.json()) as {
      title: string;
      body: string | null;
      labels: Array<{ name: string } | string>;
    };
    return {
      repo: `${owner}/${repo}`,
      number: Number(number),
      title: data.title,
      body: data.body ?? "",
      labels: data.labels.map((l) => (typeof l === "string" ? l : l.name)),
    };
  },
});
