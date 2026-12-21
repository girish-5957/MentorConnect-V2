import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { guide } from "../lib/guide.mjs";

const server = new McpServer({ name: "mentorconnect", version: "2.0.0" });
server.registerTool(
  "find_mentors",
  {
    description:
      "Rank a supplied shortlist of consenting mentors against a goal using local embeddings. No campus database access.",
    inputSchema: {
      goal: z.string().trim().min(3).max(400),
      profiles: z
        .array(
          z.object({
            name: z.string().max(100),
            title: z.string().max(100),
            skills: z.array(z.string().max(50)).max(15),
            bio: z.string().max(600),
            years: z.number().min(0).max(65),
          }),
        )
        .min(1)
        .max(100),
    },
    annotations: { readOnlyHint: true },
  },
  async ({ goal, profiles }) => {
    const mentors = profiles.map((item, id) => ({ ...item, id }));
    const { matches } = await guide({ query: goal, mentors, posts: [] });
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            mentors: matches.map((m) => ({
              name: mentors[m.id].name,
              reason: m.reason,
            })),
          }),
        },
      ],
    };
  },
);
await server.connect(new StdioServerTransport());
