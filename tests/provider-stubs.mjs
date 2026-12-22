// Preloaded only in the local integration test's Next.js child process.
// Pass test messages to the parent over IPC. Never contact a real provider.
import assert from "node:assert/strict";

assert.equal(process.env.MONGODB_URI, "mongodb://127.0.0.1:27017");
assert.match(process.env.MONGODB_DB, /^mc_test_[a-f0-9]+$/);
assert.equal(process.env.RESEND_API_KEY, "test-resend");
assert.equal(process.env.OPENAI_API_KEY, "test-openai");
const original = globalThis.fetch;
globalThis.fetch = async (input, options) => {
  const url = new URL(input.url || input);
  if (["localhost", "127.0.0.1"].includes(url.hostname))
    return original(input, options);
  const request = new Request(input, options);
  const data = await request.json();
  if (url.href === "https://api.resend.com/emails") {
    assert.equal(request.headers.get("authorization"), "Bearer test-resend");
    process.send({ mail: data });
    return Response.json({ id: "test" });
  }
  assert.equal(url.href, "https://api.openai.com/v1/chat/completions");
  assert.equal(request.headers.get("authorization"), "Bearer test-openai");
  process.send({ coaching: JSON.parse(data.messages[1].content) });
  return Response.json({
    choices: [
      {
        message: {
          tool_calls: [
            {
              function: {
                name: "propose_goal",
                arguments: JSON.stringify({
                  source: 1,
                  advice: "Practice SQL joins.",
                  goal: "Solve two SQL problems",
                }),
              },
            },
          ],
        },
      },
    ],
  });
};
