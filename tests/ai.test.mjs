import test from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { sample } from "./fixtures.mjs";
import { guide, parseProposal } from "../lib/guide.mjs";
import { embed } from "../lib/embeddings.mjs";

test("local transformer returns normalized vectors and meaningful top matches", async () => {
  const [vector] = await embed(["career"]);
  assert.equal(vector.length, 384);
  assert.ok(Math.abs(Math.hypot(...vector) - 1) < 0.0001);
  const { mentors, posts } = sample();
  for (const [query, id] of [
    ["System design", 0],
    ["Help with a product design portfolio", 1],
    ["machine learning", 2],
    ["Hackathon strategy", 3],
    ["I need help deploying a web app in the cloud", 5],
  ]) {
    const result = await guide({ mentors, posts, query });
    assert.equal(result.matches[0].id, mentors[id].id, query);
    assert.equal(result.answer, null);
  }
});
test("model tool proposals require an allowed source and safe fields", () => {
  const call = (data) =>
    parseProposal(
      {
        function: {
          name: "propose_goal",
          arguments: JSON.stringify({
            goal: "Practice SQL",
            source: 1,
            advice: "Review the joins.",
            ...data,
          }),
        },
      },
      [1],
    );
  assert.equal(call({}).goal, "Practice SQL");
  for (const input of [
    { source: 2 },
    { advice: "Visit https://example.org" },
    { goal: "" },
    { role: "mentor" },
  ])
    assert.equal(call(input), null);
});
test("MCP stdio ranks only caller-provided profiles", async () => {
  const client = new Client({ name: "test", version: "1.0" });
  try {
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: ["scripts/mcp.mjs"],
      }),
    );
    const { tools } = await client.listTools();
    assert.deepEqual(
      tools.map((t) => t.name),
      ["find_mentors"],
    );
    const response = await client.callTool({
      name: "find_mentors",
      arguments: { goal: "Cloud deployment", profiles: sample().mentors },
    });
    assert.equal(
      JSON.parse(response.content[0].text).mentors[0].name,
      "Vikram Das",
    );
  } finally {
    await client.close();
  }
});
