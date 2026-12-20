import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { sample } from "../lib/sample.mjs";
import { guide } from "../lib/guide.mjs";

const server = new McpServer({ name: "mentorconnect-lab", version: "1.0.0" });
server.registerTool(
  "find_mentors",
  {
    description:
      "Search fictional campus profiles and mentoring resources locally. No account access.",
    inputSchema: { goal: z.string().trim().min(3).max(400) },
    annotations: { readOnlyHint: true },
  },
  async ({ goal }) => {
    const { mentors, posts } = sample();
    const { matches, sources } = await guide({ query: goal, mentors, posts });
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            mentors: matches.map((m) => ({
              name: mentors.find((p) => p.id === m.id).name,
              reason: m.reason,
            })),
            resources: sources.map(
              (id) => posts.find((p) => p.id === id).title,
            ),
          }),
        },
      ],
    };
  },
);
await server.connect(new StdioServerTransport());
