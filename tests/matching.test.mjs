import test from "node:test";
import assert from "node:assert/strict";
import { parseProfile, filtersSchema } from "../lib/profile.mjs";
import { eligible, rank, signals } from "../lib/ranking.mjs";
import { change } from "../lib/actions.mjs";

const academic = {
  name: "Test User",
  branch: "Computer Science",
  degree: "UG",
  gradYear: 2021,
  city: "Pune",
  country: "India",
  types: ["Mock interview"],
  modes: ["Chat", "In person"],
  industry: "FinTech",
  interests: "Coding Club, Chess",
  bio: "Practice product interviews",
};
const student = {
  ...parseProfile(
    {
      ...academic,
      title: "Product Management",
      skills: "Python",
      desiredSkills: "SQL, Python",
    },
    "student",
  ),
  id: "student",
  role: "student",
  searches: [],
};
const alumni = {
  ...academic,
  accepting: true,
  years: 5,
  title: "Product Owner",
  company: "Test Labs",
  projects: "A GenAI assistant",
  skills: "Python, SQL, AWS",
};
const mentor = {
  ...parseProfile(alumni, "mentor"),
  id: "alumnus",
  role: "mentor",
  verified: true,
  active: true,
  rating: 4.5,
  referrals: 2,
  responseRate: 81,
  endorsements: ["Mock interview"],
};
const filter = (fields, target = mentor) =>
  eligible(student, target, filtersSchema.parse(fields));

test("structured filters combine, normalized terms match, and no score can override ineligibility", () => {
  assert.ok(
    filter({
      branch: "computer   SCIENCE",
      company: " test labs ",
      year: 2021,
      minYears: 5,
      maxYears: 5,
      degree: "UG",
      industry: "fintech",
      city: "pune",
      country: "india",
      skills: "SQL, AWS",
      interest: "chess",
      project: "genai",
      mode: "Chat",
      inPerson: true,
      service: "Mock interview",
      shared: true,
      referrals: true,
      prompt: true,
      gap: true,
      active: true,
      endorsed: "Mock interview",
      minRating: 4.5,
    }),
  );
  for (const mismatch of [
    { branch: "EE" },
    { company: "test" },
    { year: 2020 },
    { minYears: 6 },
    { maxYears: 4 },
    { degree: "PG" },
    { industry: "Education" },
    { city: "Boston" },
    { country: "Japan" },
    { skills: "SQL, R" },
    { interest: "tennis" },
    { project: "NLP" },
    { mode: "Email" },
    { service: "Hackathon prep" },
    { endorsed: "Resume review" },
    { minRating: 5 },
    { title: "Product Management" },
  ])
    assert.equal(filter(mismatch), false, JSON.stringify(mismatch));
  for (const key of ["verified", "accepting", "onboarded"])
    assert.equal(filter({}, { ...mentor, [key]: false }), false);
  assert.equal(
    filter({ prompt: true }, { ...mentor, responseRate: 80 }),
    false,
  );
  assert.equal(filter({ referrals: true }, { ...mentor, referrals: 0 }), false);
  assert.equal(filter({ gap: true }, { ...mentor, skills: ["Python"] }), false);
  assert.equal(filter({ shared: true }, { ...mentor, interests: [] }), false);
  assert.throws(() => filter({ minYears: 4, maxYears: 3 }));
  assert.throws(() => filter({ sort: "unknown" }));
});
test("skills already known are excluded and related roles produce concrete reasons", () => {
  assert.deepEqual(signals(student, mentor).teaches, ["SQL"]);
  const result = rank(student, mentor, "Product Management", 0.45);
  assert.ok(result.reasons.includes("Related role: Product Owner"));
  assert.ok(result.reasons.includes("Can teach SQL"));
  assert.ok(result.reasons.includes("Shared interest: Coding Club"));
  assert.ok(
    result.score >
      rank(
        student,
        { ...mentor, title: "Architect", skills: ["Python"] },
        "Product Management",
        0.45,
      ).score,
  );
});
test("profile, availability and mentor approval have independent permissions", () => {
  assert.throws(() => parseProfile({ ...alumni, city: "" }, "mentor"));
  assert.throws(() => parseProfile({ ...alumni, gradYear: 2100 }, "mentor"));
  assert.throws(() =>
    change({ me: mentor }, { ...alumni, action: "profile", gradYear: 2010 }),
  );
  assert.throws(() =>
    change({ me: student }, { action: "availability", accepting: true }),
  );
  assert.throws(() =>
    change(
      { me: { ...student, onboarded: false } },
      { action: "saveSearch", name: "x", filters: {} },
    ),
  );
  assert.deepEqual(
    change(
      { me: mentor },
      { action: "availability", accepting: false, verified: true },
    ).fields,
    { accepting: false },
  );
});
test("saved searches persist validated filters and always reopen on the first page", () => {
  const cmd = {
    action: "saveSearch",
    name: "PM",
    filters: { company: "Test Labs", page: 3, gap: true },
  };
  const { searches } = change({ me: student }, cmd, "one").fields;
  assert.deepEqual(searches[0], {
    id: "one",
    name: "PM",
    filters: { company: "Test Labs", gap: true, sort: "match" },
  });
  assert.throws(() =>
    change({ me: student }, { ...cmd, filters: { verified: false } }),
  );
  assert.throws(() => change({ me: { ...student, searches } }, cmd, "two"));
  assert.deepEqual(
    change(
      { me: { ...student, searches } },
      { action: "removeSearch", id: "one" },
    ).fields.searches,
    [],
  );
});
