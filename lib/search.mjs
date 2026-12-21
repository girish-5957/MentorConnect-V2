import { ObjectId } from "mongodb";
import { embed } from "./embeddings.mjs";
import { check } from "./actions.mjs";
import { filtersSchema, person, fold, filterFields } from "./profile.mjs";
import { eligible, expertise, rank, studentGoal } from "./ranking.mjs";

// Store the normalized MiniLM vector once on each profile edit. Never project it to the browser.
export async function profileVector(fields) {
  const [vector] = await embed([expertise(fields)]);
  return Buffer.from(new Float32Array(vector).buffer).toString("base64");
}
function cosine(query, encoded) {
  if (!encoded) return 0;
  const b = Buffer.from(encoded, "base64");
  if (b.length !== query.length * 4) return 0;
  let dot = 0;
  for (let i = 0; i < query.length; i++) dot += query[i] * b.readFloatLE(4 * i);
  return dot;
}
export async function allowed(auth) {
  const { db, user, role } = auth;
  if (role === "student") return true;
  return !!(await db.collection("VerifiedAlumni").findOne({ _id: user._id }));
}
// Reduce each mentor's indexed session history before bringing it into Node.
// A cancelled request counts only when the mentor had already responded.
export async function mentorStats(db, ids, company) {
  const replied = {
    $or: [
      { $gt: ["$respondedAt", 0] },
      { $in: ["$status", ["accepted", "declined"]] },
    ],
  };
  const confirmed = { $gt: ["$referralConfirmedAt", 0] };
  const rows = await db
    .collection("sessions")
    .aggregate([
      { $match: { mentor: { $in: ids } } },
      {
        $group: {
          _id: "$mentor",
          count: { $sum: { $cond: [{ $gt: ["$rating", 0] }, 1, 0] } },
          rating: { $avg: "$rating" },
          endorsements: {
            $addToSet: { $cond: [{ $gte: ["$rating", 4] }, "$service", null] },
          },
          responded: { $sum: { $cond: [replied, 1, 0] } },
          requests: {
            $sum: {
              $cond: [
                { $or: [replied, { $eq: ["$status", "pending"] }] },
                1,
                0,
              ],
            },
          },
          referrals: {
            $sum: {
              $cond: [
                company
                  ? {
                      $and: [
                        confirmed,
                        {
                          $eq: [
                            "$referralEmployer",
                            { $literal: fold(company) },
                          ],
                        },
                      ],
                    }
                  : confirmed,
                1,
                0,
              ],
            },
          },
        },
      },
    ])
    .toArray();
  const lookup = new Map(rows.map((r) => [r._id, r]));
  return (id) => {
    const row = lookup.get(id);
    return {
      rating: row?.rating ?? null,
      count: row?.count || 0,
      endorsements: row?.endorsements.filter(Boolean) || [],
      referrals: row?.referrals || 0,
      responseRate: row?.requests ? (100 * row.responded) / row.requests : null,
    };
  };
}
const approvalStages = [
  {
    $lookup: {
      from: "VerifiedAlumni",
      localField: "_id",
      foreignField: "_id",
      as: "approval",
    },
  },
  { $match: { "approval.0": { $exists: true } } },
];
async function requireProfile(auth) {
  check(
    auth?.user.onboarded && (await allowed(auth)),
    "Complete your profile and verification to see mentors.",
  );
}
export async function suggestions(auth) {
  await requireProfile(auth);
  const fields = [...Object.keys(filterFields), "interests", "skills"];
  const projection = Object.fromEntries(fields.map((k) => [k, 1]));
  const options = Object.fromEntries(fields.map((k) => [k, new Set()]));
  const cursor = auth.db.collection("AlumniData").aggregate([
    {
      $match: {
        accepting: true,
        onboarded: true,
        _id: { $ne: auth.user._id },
      },
    },
    ...approvalStages,
    { $project: projection },
  ]);
  for await (const u of cursor)
    for (const key of fields) {
      const values = Array.isArray(u[key]) ? u[key] : [u[key]];
      for (const v of values)
        if (v && options[key].size < 150) options[key].add(v);
    }
  return Object.fromEntries(fields.map((k) => [k, [...options[k]].sort()]));
}
export async function directory(db, ids, onlyOpen = true, filters = {}) {
  if (ids?.length === 0) return [];
  const filter = { onboarded: true };
  if (onlyOpen) filter.accepting = true;
  for (const field of Object.keys(filterFields))
    if (filters[field]) filter["lookup." + field] = fold(filters[field]);
  if (filters.year) filter.gradYear = filters.year;
  if (filters.minYears != null || filters.maxYears != null)
    filter.years = {
      $gte: filters.minYears ?? 0,
      $lte: filters.maxYears ?? 65,
    };
  if (filters.service) filter.types = filters.service;
  if (filters.mode) filter.modes = filters.mode;
  if (ids)
    filter._id = {
      $in: ids.filter((x) => ObjectId.isValid(x)).map((x) => new ObjectId(x)),
    };
  const alumni = await db
    .collection("AlumniData")
    .aggregate([
      { $match: filter },
      ...approvalStages,
      {
        $project: {
          name: 1,
          branch: 1,
          degree: 1,
          gradYear: 1,
          company: 1,
          industry: 1,
          title: 1,
          years: 1,
          skills: 1,
          interests: 1,
          projects: 1,
          bio: 1,
          city: 1,
          country: 1,
          modes: 1,
          types: 1,
          accepting: 1,
          lastActive: 1,
          onboarded: 1,
          matchVector: 1,
        },
      },
    ])
    .toArray();
  if (!alumni.length) return [];
  const stats = await mentorStats(
    db,
    alumni.map((u) => String(u._id)),
    filters.company,
  );
  return alumni.map((u) => ({
    ...person(u, "mentor", true),
    ...stats(String(u._id)),
    vector: u.matchVector,
  }));
}
export function publicProfile(m) {
  const item = { ...m };
  delete item.vector;
  return item;
}
export async function search(auth, input, limit = 12) {
  await requireProfile(auth);
  const filters = filtersSchema.parse(input);
  const me = person(auth.user, auth.role, false);
  const candidates = (
    await directory(auth.db, undefined, true, filters)
  ).filter((m) => eligible(me, m, filters));
  if (!candidates.length) return { total: 0, results: [] };
  const { query, page, sort } = filters;
  const [base, focus] = await embed([
    studentGoal(me),
    ...(query ? [query] : []),
  ]);
  const ranked = candidates.map((m) => {
    const profile = cosine(base, m.vector);
    const similarity = focus
      ? 0.9 * cosine(focus, m.vector) + 0.1 * profile
      : profile;
    const { score, reasons } = rank(me, m, query, similarity);
    return { m, score, reasons };
  });
  const prop = {
    experience: "years",
    rating: "rating",
    referrals: "referrals",
  }[sort];
  ranked.sort(
    (a, b) =>
      (prop && b.m[prop] - a.m[prop]) ||
      b.score - a.score ||
      a.m.id.localeCompare(b.m.id),
  );
  return {
    total: ranked.length,
    results: ranked
      .slice((page - 1) * limit, page * limit)
      .map(({ m, reasons }) => ({ ...publicProfile(m), reasons })),
  };
}
