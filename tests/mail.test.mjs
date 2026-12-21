import test from "node:test";
import assert from "node:assert/strict";
import {
  mailConfigured,
  recoveryOrigin,
  sendAccountMail,
} from "../lib/account-mail.mjs";

const env = {
  RESEND_API_KEY: "mock-key",
  EMAIL_FROM: "campus@example.invalid",
};
const message = {
  to: "student@example.invalid",
  subject: "Test",
  text: "Verification",
};

test("HTTPS email sends only the expected fields to the configured provider", async () => {
  let calls = 0;
  await sendAccountMail(
    { ...message, extra: "private" },
    env,
    async (url, options) => {
      calls++;
      assert.equal(url, "https://api.resend.com/emails");
      assert.equal(options.method, "POST");
      assert.equal(options.redirect, "error");
      assert.equal(options.headers.Authorization, "Bearer mock-key");
      assert.deepEqual(JSON.parse(options.body), {
        ...message,
        from: env.EMAIL_FROM,
        to: [message.to],
      });
      return new Response("{}", { status: 200 });
    },
  );
  assert.equal(calls, 1);
});
test("incomplete mail settings and rejected delivery cannot report success", async () => {
  assert.equal(mailConfigured({}), false);
  assert.equal(
    mailConfigured({ EMAIL_USER: "user", EMAIL_PASS: "mock" }),
    true,
  );
  assert.equal(mailConfigured({ RESEND_API_KEY: "mock-key" }), false);
  await assert.rejects(sendAccountMail(message, {}), /unavailable/);
  await assert.rejects(
    sendAccountMail(
      message,
      env,
      async () => new Response("private", { status: 403 }),
    ),
    /^Error: Account email delivery failed$/,
  );
});
test("recovery links use the configured HTTPS host or the Render service origin", () => {
  const render = { RENDER_EXTERNAL_URL: "https://campus.onrender.com" };
  assert.equal(recoveryOrigin(render), render.RENDER_EXTERNAL_URL);
  assert.equal(
    recoveryOrigin({
      ...render,
      NEXT_PUBLIC_HOST: "https://mentors.example.edu/",
    }),
    "https://mentors.example.edu",
  );
  assert.equal(
    recoveryOrigin({ ...render, NEXT_PUBLIC_HOST: "http://localhost:3000" }),
    null,
  );
  assert.equal(
    recoveryOrigin({ NEXT_PUBLIC_HOST: "http://localhost:3000" }),
    "http://localhost:3000",
  );
  assert.equal(
    recoveryOrigin({ NEXT_PUBLIC_HOST: "http://campus.example.edu" }),
    null,
  );
  assert.equal(recoveryOrigin({}), null);
});
