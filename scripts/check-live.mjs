import { issueCode } from "../lib/campus.mjs";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { MongoClient, ObjectId } from "mongodb";
import bcrypt from "bcryptjs";
import { setTimeout as pause } from "node:timers/promises";

// The integration test targets loopback only and owns one fresh random database.
const uri = "mongodb://127.0.0.1:27017";
const port = 3317;
const root = "http://127.0.0.1:" + port + "/api/";
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 4000 });
const name = "mc_test_" + crypto.randomUUID().replaceAll("-", "");
const db = client.db(name);
const _id = new ObjectId();
let server;
try {
  const key = crypto.randomUUID();
  const password = crypto.randomUUID();
  const email = "coordinator@example.invalid";
  await db.collection("StudentData").insertOne({
    _id,
    name: "Admin",
    email,
    password: await bcrypt.hash(password, 10),
  });
  server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-p",
      String(port),
      "-H",
      "127.0.0.1",
    ],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        MONGODB_URI: uri,
        MONGODB_DB: name,
        CAMPUS_ADMIN_IDS: String(_id),
        JWT_SECRET: key,
        STUDENT_EMAIL_DOMAINS: "example.invalid",
        CAMPUS_INVITE: "",
        ENABLE_COACH: "false",
      },
    },
  );
  for (let i = 0; i < 50; i++) {
    await pause(250);
    if (server.exitCode !== null) throw Error("Server did not start");
    try {
      if ((await fetch(root + "workspace")).ok) break;
    } catch {}
  }

  function actor() {
    let cookie = "";
    return async function call(url, data, status = 200) {
      const result = await fetch(root + url, {
        method: data ? "POST" : "GET",
        headers: { cookie, "Content-Type": "application/json" },
        body: data ? JSON.stringify(data) : undefined,
      });
      if (result.headers.has("set-cookie"))
        cookie = result.headers.get("set-cookie").split(";")[0];
      const body = await result.json();
      if (result.status !== status) {
        console.error(result.status, body.error, url, data?.action);
        throw Error("Bad response");
      }
      return body;
    };
  }
  const student = actor(),
    mentor = actor(),
    other = actor();
  const profile = (role) => ({
    role,
    name: "Test " + role,
    email: crypto.randomUUID() + "@example.invalid",
    password: crypto.randomUUID(),
    title: "Engineer",
    years: 5,
    company: "School",
    skills: "Python, Cloud",
    bio: "I work in data science.",
    action: "register",
    verified: true,
  });
  const a = profile("student"),
    b = profile("mentor");
  const c = profile("student");
  await student("account", { ...a, email: "wrong@elsewhere.invalid" }, 400);
  await student("account", a, 400);
  for (const data of [a, c])
    await issueCode(
      db,
      data.email,
      async (code) => {
        data.code = code;
      },
      key,
    );
  await student("account", a);
  await student("account", a, 400);
  console.log("domain, verification code and replay checks ok");
  await mentor("account", b);
  await other("account", c);
  assert.equal((await mentor("workspace")).me.verified, false);
  await mentor(
    "workspace",
    { action: "publish", kind: "interviews", title: "sample", body: "test" },
    400,
  );
  const admin = actor();
  await admin("account", { action: "login", role: "student", password, email });
  const inbox = await admin("admin");
  assert.equal(inbox.alumni[0].password, undefined);
  const approval = { action: "verify", id: inbox.alumni[0]._id };
  await student("admin", approval, 400);
  await admin("admin", approval);
  assert.equal((await mentor("workspace")).me.verified, true);
  const { id } = (await mentor("workspace")).me;
  assert.ok((await student("workspace")).mentors.some((m) => m.id === id));
  console.log("accounts and verification ok");
  await student("workspace", {
    action: "request",
    id,
    title: "practice",
    when: Date.now() + 3600000,
  });
  const session = (await mentor("workspace")).sessions[0].id;
  await student("workspace", { action: "accept", id: session }, 400);
  await mentor("workspace", { action: "accept", id: session });
  await student("workspace", { action: "message", id: session, body: "test" });
  await other(
    "workspace",
    { action: "message", id: session, body: "test" },
    400,
  );
  assert.equal((await other("workspace")).sessions.length, 0);
  assert.equal(
    (await mentor("workspace")).sessions[0].messages[0].body,
    "test",
  );
  console.log("private sessions ok");
  await mentor("workspace", {
    action: "publish",
    kind: "interviews",
    title: "Test SQL",
    body: "test",
  });
  const post = (await student("workspace")).posts[0].id;
  await student("workspace", { action: "reply", id: post, body: "question" });
  await student("workspace", { action: "vote", id: post });
  await student("workspace", { action: "save", id: post });
  assert.ok((await student("workspace")).me.saved.includes(post));
  await student("account", {
    action: "contact",
    name: "Test",
    email: a.email,
    message: "Test report",
  });
  await student("account", { action: "logout" });
  assert.equal((await student("workspace")).demo, true);
  await student("account", { ...a, action: "login" });
  assert.equal((await student("workspace")).me.email, a.email);
  console.log("post, contact and login ok");
  assert.ok((await student("guide", { query: "data science" })).matches.length);
  console.log("live AI ok");

  const report = (await admin("admin")).contact[0];
  await admin("admin", { action: "resolve", id: report._id });
  assert.equal((await admin("admin")).contact.length, 0);
  await admin("admin", { action: "hide", id: post });
  assert.equal((await student("workspace")).posts.length, 0);
  await admin("admin", { action: "revoke", id });
  assert.equal((await mentor("workspace")).me.verified, false);
  console.log("moderation ok");
} finally {
  server?.kill();
  try {
    await db.dropDatabase();
  } finally {
    await client.close();
  }
}
