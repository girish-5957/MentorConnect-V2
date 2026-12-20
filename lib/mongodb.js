import { MongoClient, ObjectId } from "mongodb";
import jwt from "jsonwebtoken";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Invalid, check } from "./actions.mjs";

export const configured = () =>
  Boolean(process.env.MONGODB_URI && process.env.JWT_SECRET?.length >= 32);
// IDs are assigned by MongoDB. Email ownership alone never confers privileges.
export const admin = (user) =>
  (process.env.CAMPUS_ADMIN_IDS || "")
    .split(",")
    .map((s) => s.trim())
    .includes(String(user._id));
export const accounts = (role) =>
  role === "mentor" ? "AlumniData" : "StudentData";
export async function database() {
  check(
    configured(),
    "Campus accounts need MongoDB and a signing key. You can still explore the demo.",
  );
  if (!globalThis.mentorDB) {
    const client = new MongoClient(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    globalThis.mentorDB = client
      .connect()
      .then(async () => {
        const db = client.db(process.env.MONGODB_DB || "Bridge");
        for (const role of ["mentor", "student"])
          await db
            .collection(accounts(role))
            .createIndex({ email: 1 }, { unique: true });
        await db.collection("sessions").createIndex({ student: 1, when: -1 });
        await db.collection("sessions").createIndex({ mentor: 1, when: -1 });
        await db
          .collection("CampusCodes")
          .createIndex({ expires: 1 }, { expireAfterSeconds: 0 });
        await db.collection("posts").createIndex({ created: -1 });
        return db;
      })
      .catch((error) => {
        globalThis.mentorDB = null;
        throw error;
      });
  }
  return globalThis.mentorDB;
}
export function respond(data, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export function failure(e) {
  if (e instanceof Invalid) return respond({ error: e.message }, 400);
  if (e instanceof ZodError)
    return respond(
      {
        error:
          "Check your entries. Use short, non-empty fields and a future date within 180 days.",
      },
      400,
    );
  if (e?.code === 11000)
    return respond(
      { error: "This account already exists. Try signing in." },
      409,
    );
  console.error("MentorConnect operation failed", e.name, e.code);
  return respond(
    { error: "Service unavailable. Please try again shortly." },
    503,
  );
}
const limits = new Map();
export async function bodyFor(req, max = 60) {
  check(
    req.headers.get("content-type")?.startsWith("application/json"),
    "Expected JSON.",
  );
  const origin = req.headers.get("origin");
  check(
    !origin ||
      new URL(origin).host === req.headers.get("host") ||
      origin === process.env.NEXT_PUBLIC_HOST,
    "Unexpected origin.",
  );
  const key =
    req.nextUrl.pathname + ":" + (req.headers.get("x-real-ip") || "local");
  const now = Date.now();
  for (const [k, v] of limits) if (v.until <= now) limits.delete(k);
  const entry = limits.get(key) || { until: now + 60000, hits: 0 };
  limits.set(key, entry);
  check(++entry.hits <= max, "Too many attempts. Try again in a minute.");
  const text = await req.text();
  check(text.length < 12000, "Request too large.");
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new Invalid("Invalid JSON");
  }
  check(body && typeof body === "object" && !Array.isArray(body));
  return body;
}
export function sessionCookie(response, user, role) {
  const token = user
    ? jwt.sign(
        { sub: String(user._id), role, version: user.sessionVersion || 0 },
        process.env.JWT_SECRET,
        { expiresIn: "7d" },
      )
    : "";
  response.cookies.set("mc_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: user ? 604800 : 0,
    path: "/",
  });
  return response;
}
export async function identity(req) {
  const cookie = req.cookies.get("mc_session")?.value;
  if (!cookie || !configured()) return null;
  let claims;
  try {
    claims = jwt.verify(cookie, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
  } catch {
    return null;
  }
  const db = await database();
  const user = await db
    .collection(accounts(claims.role))
    .findOne({ _id: new ObjectId(claims.sub) });
  if (!user || claims.version !== (user.sessionVersion || 0)) return null;
  return { db, user, role: claims.role };
}
function person(u, role, verified) {
  return {
    id: String(u._id),
    role,
    name: u.name,
    title: u.title || u.degree || "",
    company: u.company || "",
    bio: u.bio || "",
    skills: Array.isArray(u.skills)
      ? u.skills.filter((s) => typeof s === "string")
      : [],
    years: Number(u.years) || 0,
    verified,
  };
}
export async function snapshot({ db, user, role }) {
  const id = String(user._id);
  const [verified, sessions, posts] = await Promise.all([
    db.collection("VerifiedAlumni").find().limit(1000).toArray(),
    db
      .collection("sessions")
      .find({ [role]: id })
      .sort({ when: -1 })
      .limit(100)
      .toArray(),
    db
      .collection("posts")
      .find({ hidden: { $ne: true } })
      .sort({ created: -1 })
      .limit(200)
      .toArray(),
  ]);
  const ids = verified.map((doc) => doc._id);
  const alumni = await db
    .collection("AlumniData")
    .find({ _id: { $in: ids } })
    .toArray();
  const mentors = alumni.map((u) => person(u, "mentor", true));
  const me = {
    ...person(
      user,
      role,
      role === "mentor" && mentors.some((m) => m.id === id),
    ),
    email: user.email,
    saved: user.saved || [],
    goals: user.goals || [],
    seen: user.seen || 0,
  };
  if (role === "mentor" && !me.verified) {
    return {
      me,
      admin: admin(user),
      mentors: [],
      posts: [],
      sessions: [],
      demo: false,
    };
  }
  const clean = ({ _id, ...rest }) => ({ ...rest, id: String(_id) });
  return {
    admin: admin(user),
    coach: process.env.ENABLE_COACH === "true" && !!process.env.OPENAI_API_KEY,
    me,
    mentors,
    posts: posts.map(clean),
    sessions: sessions.map(clean),
    demo: false,
  };
}
export async function persist({ db, user, role }, op) {
  const { bucket, insert, record, fields } = op;
  const mine = bucket === "me";
  const col = db.collection(mine ? accounts(role) : bucket);
  if (insert) {
    const { id, ...doc } = fields;
    await col.insertOne({ _id: id, ...doc });
    return;
  }
  const revision = (mine ? user : record).revision;
  const result = await col.updateOne(
    {
      _id: mine ? user._id : record.id,
      revision: revision ?? { $exists: false },
    },
    { $set: fields, $inc: { revision: 1 } },
  );
  check(result.matchedCount, "This item changed. Refresh and try again.");
}
