import { checkDeployment } from "./check-deployment.mjs";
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
  const invite = crypto.randomUUID();
  const password = crypto.randomUUID();
  const email = "coordinator@example.invalid";
  await db.collection("StudentData").insertOne({
    _id,
    name: "Admin",
    onboarded: true,
    email,
    password: await bcrypt.hash(password, 10),
  });
  server = spawn(
    process.execPath,
    [
      "--import",
      "./tests/provider-stubs.mjs",
      "node_modules/next/dist/bin/next",
      "start",
      "-p",
      String(port),
      "-H",
      "127.0.0.1",
    ],
    {
      stdio: ["ignore", "inherit", "inherit", "ipc"],
      env: {
        ...process.env,
        MONGODB_URI: uri,
        MONGODB_DB: name,
        CAMPUS_ADMIN_IDS: String(_id),
        JWT_SECRET: key,
        STUDENT_EMAIL_DOMAINS: "example.invalid",
        CAMPUS_INVITE: invite,
        RESEND_API_KEY: "test-resend",
        EMAIL_FROM: "team@example.invalid",
        NEXT_PUBLIC_HOST: "https://campus.example.invalid",
        OPENAI_API_KEY: "test-openai",
        EMAIL_USER: "",
        EMAIL_PASS: "",
        ENABLE_COACH: "true",
      },
    },
  );
  const mail = [],
    coaching = [];
  server.on("message", (msg) => {
    if (msg.mail) mail.push(msg.mail);
    if (msg.coaching) coaching.push(msg.coaching);
  });
  for (let i = 0; i < 50; i++) {
    await pause(250);
    if (server.exitCode !== null) throw Error("Server did not start");
    try {
      if ((await fetch(root + "workspace")).ok) break;
    } catch {}
  }

  const release = await checkDeployment(new URL(root).origin);
  assert.ok(release.invite && release.verifyEmail);
  assert.ok(release.recovery && release.coach);
  console.log("deployment check passed");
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
      if (![status].flat().includes(result.status)) {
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
    title: role === "student" ? "Product Management" : "Product Owner",
    branch: "CS",
    degree: "UG",
    gradYear: 2022,
    industry: "FinTech",
    city: "Pune",
    country: "India",
    interests: "Coding Club",
    projects: "GenAI analytics",
    types: ["Mock interview", "Project guidance"],
    modes: ["Chat", "Email"],
    accepting: true,
    desiredSkills: "Cloud",
    years: 5,
    company: "School",
    skills: role === "mentor" ? "Python, Cloud" : "Python",
    bio: "I work in data science.",
    action: "register",
    invite,
    verified: true,
  });
  const a = profile("student"),
    b = profile("mentor");
  const c = profile("student");
  assert.equal((await student("workspace")).me, null);
  assert.equal((await student("workspace")).invite, true);
  for (const payload of [
    { ...a, invite: undefined },
    { ...b, invite: "wrong" },
    { ...a, action: "code", invite: "wrong" },
  ]) {
    const denied = await student("account", payload, 400);
    assert.match(denied.error, /invite/);
  }
  assert.equal((await student("health")).ready, true);
  await student("matches", undefined, 401);
  await student("matches", {}, 401);
  await student("guide", { query: "cloud" }, 401);
  await student("account", { ...a, email: "wrong@elsewhere.invalid" }, 400);
  await student("account", a, 400);
  for (const data of [a, c]) {
    await student("account", {
      action: "code",
      email: data.email,
      role: data.role,
      invite,
    });
    const message = mail.shift();
    assert.deepEqual(message.to, [data.email]);
    data.code = message.text.match(/\b[0-9]{8}\b/)[0];
  }
  await student("account", a);
  await student("account", a, 400);
  console.log("domain, verification code and replay checks ok");
  await mentor("account", b);
  await other("account", c);
  assert.equal((await student("workspace")).me.onboarded, false);
  await student("matches", {}, 400);
  await student(
    "workspace",
    { action: "publish", kind: "questions", title: "Test", body: "Hi" },
    400,
  );
  const update = (
    user,
    {
      name,
      title,
      branch,
      degree,
      gradYear,
      industry,
      city,
      country,
      interests,
      projects,
      types,
      modes,
      accepting,
      years,
      company,
      skills,
      bio,
      desiredSkills,
    },
  ) =>
    user("workspace", {
      action: "profile",
      name,
      title,
      branch,
      degree,
      gradYear,
      industry,
      city,
      country,
      interests,
      projects,
      types,
      modes,
      accepting,
      years,
      company,
      skills,
      bio,
      desiredSkills,
    });
  await update(student, a);
  await update(mentor, b);
  await update(other, c);
  await mentor("matches", {}, 400);
  assert.equal((await student("matches", {})).total, 0);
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
  assert.deepEqual((await student("matches")).company, ["School"]);
  await student("workspace", {
    action: "saveSearch",
    name: "Interviews",
    filters: { company: "School", service: "Mock interview" },
  });
  assert.equal((await other("workspace")).me.searches.length, 0);
  const hits = await student("matches", {
    query: "Product Management",
    company: "school",
    service: "Mock interview",
    gap: true,
    active: true,
    shared: true,
    project: "genai",
    branch: "cs",
  });
  assert.equal(hits.results[0].id, id);
  assert.ok(
    hits.results[0].reasons.some((text) => text.includes("Product Owner")),
  );
  for (const secret of [
    "email",
    "password",
    "matchVector",
    "vector",
    "resetDigest",
  ])
    assert.ok(!(secret in hits.results[0]));
  assert.equal((await student("matches", { minYears: 6 })).total, 0);
  await student("workspace", { action: "save", id });
  assert.equal((await student("workspace")).mentors[0].id, id);
  await mentor("workspace", { action: "availability", accepting: false });
  assert.deepEqual((await student("matches")).company, []);
  assert.equal((await student("matches", {})).total, 0);
  await student(
    "workspace",
    {
      action: "request",
      title: "Test",
      when: Date.now() + 7200000,
      mode: "Chat",
      service: "Mock interview",
      id,
    },
    400,
  );
  await mentor("workspace", { action: "availability", accepting: true });
  await student(
    "workspace",
    {
      action: "request",
      title: "Test",
      when: Date.now() + 7200000,
      mode: "In person",
      service: "Mock interview",
      id,
    },
    400,
  );
  console.log("accounts and verification ok");
  await student("workspace", {
    action: "request",
    id,
    title: "practice",
    service: "Mock interview",
    mode: "Email",
    when: Date.now() + 3600000,
  });
  const session = (await mentor("workspace")).sessions[0].id;
  await student("workspace", { action: "accept", id: session }, 400);
  assert.equal((await student("workspace")).sessions[0].peerEmail, undefined);
  await mentor("workspace", { action: "accept", id: session });
  assert.equal((await student("workspace")).sessions[0].peerEmail, b.email);
  await student("workspace", { action: "review", id: session, rating: 5 }, 400);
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
  await db
    .collection("sessions")
    .updateOne({ _id: session }, { $set: { when: Date.now() - 7200000 } });
  await student("workspace", { action: "review", id: session, rating: 5 });
  await student("workspace", { action: "review", id: session, rating: 3 }, 400);
  await mentor("workspace", { action: "refer", id: session });
  assert.equal((await student("matches", { referrals: true })).total, 0);
  await student("workspace", { action: "confirmReferral", id: session });
  const reviewed = await student("matches", {
    company: "School",
    referrals: true,
    prompt: true,
    minRating: 4.5,
    endorsed: "Mock interview",
  });
  assert.equal(reviewed.results[0].referrals, 1);
  assert.equal(reviewed.results[0].rating, 5);
  await update(mentor, { ...b, company: "Another" });
  assert.equal(
    (await student("matches", { company: "Another", referrals: true })).total,
    0,
  );
  console.log("private sessions, ratings and confirmed referrals ok");
  const prompt = { query: "Test SQL", generate: true };
  assert.equal((await student("guide", prompt)).coachStatus, "no_sources");
  assert.equal(coaching.length, 0);
  await mentor("workspace", {
    action: "publish",
    coachAllowed: "on",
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
  assert.equal((await student("workspace")).me, null);
  await student("account", { ...a, action: "login" });
  assert.equal((await student("workspace")).me.email, a.email);
  const saved = (await student("workspace")).me.searches[0];
  assert.equal(saved.name, "Interviews");
  assert.equal((await student("matches", saved.filters)).total, 0);
  await student("workspace", { action: "removeSearch", id: saved.id });
  console.log("post, contact, saved searches and login ok");
  assert.ok((await student("guide", { query: "data science" })).matches.length);
  assert.equal(coaching.length, 0);
  const coached = await student("guide", prompt);
  assert.equal(coached.goal, "Solve two SQL problems");
  assert.equal(coached.answer, "Practice SQL joins. [1]");
  assert.deepEqual(coaching, [
    {
      question: prompt.query,
      excerpts: [{ source: 1, text: "Test SQL. test" }],
    },
  ]);
  console.log("local matching and simulated opt-in coaching ok");

  const report = (await admin("admin")).contact[0];
  await admin("admin", { action: "resolve", id: report._id });
  assert.equal((await admin("admin")).contact.length, 0);
  await admin("admin", { action: "hide", id: post });
  assert.equal((await student("workspace")).posts.length, 0);
  // Competing proposals overlap by 15 minutes. Only one may become accepted.
  const when = Date.now() + 90000000;
  const booking = {
    action: "request",
    id,
    title: "Calendar conflict",
    service: "Mock interview",
    mode: "Chat",
    when,
  };
  await student("workspace", booking);
  await other("workspace", { ...booking, when: when + 900000 });
  const pending = (await mentor("workspace")).sessions.filter(
    (s) => s.status === "pending",
  );
  assert.equal(pending.length, 2);
  const decisions = await Promise.allSettled(
    pending.map((s) =>
      mentor("workspace", { action: "accept", id: s.id }, [200, 400, 409]),
    ),
  );
  assert.ok(decisions.every((res) => res.status === "fulfilled"));
  const accepted = (await mentor("workspace")).sessions.filter(
    (s) => s.title === booking.title && s.status === "accepted",
  );
  assert.equal(accepted.length, 1);
  console.log("competing booking check ok");
  await admin("admin", { action: "revoke", id });
  assert.equal((await mentor("workspace")).me.verified, false);
  assert.equal((await student("matches", {})).total, 0);
  console.log("moderation ok");

  const guest = actor();
  const forgot = { action: "forgot", role: "student", email: a.email };
  await guest("account", { ...forgot, email: "missing@example.invalid" });
  assert.equal(mail.length, 0);
  await guest("account", forgot);
  const resetEmail = mail.shift();
  assert.deepEqual(resetEmail.to, [a.email]);
  const link = new URL(resetEmail.text.split(" ").at(-1));
  assert.equal(
    link.origin + link.pathname,
    "https://campus.example.invalid/resetPassword",
  );
  const reset = {
    action: "reset",
    role: link.searchParams.get("role"),
    token: link.searchParams.get("token"),
    password: crypto.randomUUID(),
  };
  await guest("account", reset);
  assert.equal((await student("workspace")).me, null);
  await guest("account", reset, 400);
  await student("account", { ...a, action: "login", password: reset.password });
  console.log(
    "simulated recovery mail, single-use reset and session revocation ok",
  );
  // Exercise ranking over a campus-sized collection, independent of page order.
  // Reuse vectors for identical descriptions. This database is private to this test.
  const { profileVector } = await import("../lib/search.mjs");
  const { parseProfile, fold, filterFields } =
    await import("../lib/profile.mjs");
  const profiles = await Promise.all(
    [
      {
        title: "Mechanical Engineer",
        skills: "CAD, Manufacturing",
        bio: "Mechanical design and testing of turbines",
        industry: "Energy",
        projects: "Hydraulics",
      },
      {
        title: "Product Owner",
        skills: "Cloud, Research",
        bio: "Product management strategy and product owner interviews",
        industry: "FinTech",
        projects: "Payments dashboard",
      },
      {
        title: "Site Reliability Engineer",
        skills: "Kubernetes, Linux, AWS",
        bio: "Deploying web applications, server infrastructure and cloud hosting",
        industry: "IT",
        projects: "Kubernetes clusters",
      },
    ].map(async (values) => {
      const fields = parseProfile(
        { ...b, company: "Lab", ...values },
        "mentor",
      );
      return {
        ...fields,
        lookup: Object.fromEntries(
          Object.keys(filterFields).map((k) => [k, fold(fields[k])]),
        ),
        matchVector: await profileVector(fields),
      };
    }),
  );
  const batch = Array.from({ length: 1000 }, (_, i) => ({
    ...profiles[i === 998 ? 1 : i === 999 ? 2 : 0],
    _id: new ObjectId(),
    email: "test" + i + "@example.invalid",
    name: "User " + i,
  }));
  await db.collection("AlumniData").insertMany(batch);
  await db
    .collection("VerifiedAlumni")
    .insertMany(batch.map(({ _id }) => ({ _id })));
  const base = await student("matches", {});
  assert.equal(base.total, 1000);
  assert.equal(base.results.length, 12);
  assert.equal(base.results[0].title, "Product Owner");
  const query = "How can I deploy a web application to a production server?";
  const focused = await student("matches", { query });
  assert.equal(focused.results[0].title, "Site Reliability Engineer");
  const end = await student("matches", { page: 84 });
  assert.equal(end.results.length, 4);
  assert.ok(!end.results.some((x) => base.results.some((y) => x.id === y.id)));
  const filtered = await student("matches", { skills: "CAD", query });
  assert.equal(filtered.total, 998);
  assert.ok(filtered.results.every((x) => x.title === "Mechanical Engineer"));
  console.log(
    "1000 profiles, semantic reranking, hard filters and pagination ok",
  );
} finally {
  server?.kill();
  try {
    await db.dropDatabase();
  } finally {
    await client.close();
  }
}
