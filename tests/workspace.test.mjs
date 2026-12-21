import test from "node:test";
import assert from "node:assert/strict";
import { sample, applyLocal } from "./fixtures.mjs";
import { change, unread } from "../lib/actions.mjs";

const start = sample();
const run = (input, state = start) =>
  applyLocal(state, change(state, input, "test-id"));
test("only verified alumni publish interview reports", () => {
  const data = {
    action: "publish",
    kind: "interviews",
    title: "Interview",
    body: "Process",
  };
  assert.throws(() => run({ ...data, verified: true }));
  assert.throws(() =>
    run(data, { ...start, me: { role: "mentor", verified: false } }),
  );
  const next = run(data, { ...start, me: start.mentors[0] });
  assert.equal(next.posts[0].author, start.mentors[0].id);
});
test("session proposal, acceptance, messaging and cancellation", () => {
  const state = run({
    action: "request",
    service: "Mock interview",
    mode: "Chat",
    id: "mentor0",
    title: "Backend",
    when: Date.now() + 864000000,
  });
  const id = "test-id";
  assert.throws(() => run({ action: "accept", id }, state));
  assert.throws(() => run({ action: "message", id, body: "No" }, state));
  const accepted = run(
    { action: "accept", id },
    { ...state, me: start.mentors[0] },
  );
  const message = run(
    { action: "message", id, body: "Hi", from: "fake" },
    accepted,
  );
  assert.equal(unread(message.sessions[0], start.me), 1);
  const cancelled = run({ action: "cancel", id }, message);
  assert.throws(() => run({ action: "message", id, body: "No" }, cancelled));
  assert.throws(() =>
    run(
      { action: "message", id, body: "No" },
      { ...message, me: start.mentors[1] },
    ),
  );
});
test("past, conflicting and unverified bookings are denied", () => {
  const data = {
    action: "request",
    service: "Mock interview",
    mode: "Chat",
    title: "Practice",
    id: "mentor1",
  };
  for (const when of [1, start.sessions[0].when, Date.now() + 181 * 86400000])
    assert.throws(() => run({ ...data, when }));
  assert.throws(() =>
    run({ ...data, when: Date.now() + 600000 }, { ...start, mentors: [] }),
  );
});
test("join, vote and bookmark are reversible", () => {
  for (const action of ["join", "vote", "save"]) {
    const cmd = { action, id: "post6" };
    const after = run(cmd, run(cmd));
    assert.deepEqual(after.me.saved, []);
    assert.equal(
      after.posts[6].members.length + after.posts[6].votes.length,
      0,
    );
  }
});
test("profile updates cannot grant a role or replace email", () => {
  const fields = {
    action: "profile",
    name: "Student",
    title: "CS",
    bio: "My interests",
    degree: "UG",
    gradYear: 2026,
    branch: "CS",
    types: ["General advice"],
    modes: ["Chat"],
    skills: "Python, Python, SQL",
    role: "mentor",
    verified: true,
    email: "x",
  };
  const { me } = run(fields);
  assert.equal(me.role, "student");
  assert.ok(!me.verified && !me.email);
  assert.deepEqual(me.skills, ["Python", "SQL"]);
});
