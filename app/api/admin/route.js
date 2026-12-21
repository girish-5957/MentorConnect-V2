import { ObjectId } from "mongodb";
import { bodyFor, identity, respond, failure, admin } from "@/lib/mongodb";
import { check } from "@/lib/actions.mjs";
import { z } from "zod";

async function requireAdmin(req) {
  const auth = await identity(req);
  check(auth && admin(auth.user), "Coordinator access required.");
  return auth;
}
export async function GET(req) {
  try {
    const { db } = await requireAdmin(req);
    const [alumni, verified, contact, posts] = await Promise.all([
      db
        .collection("AlumniData")
        .find(
          { onboarded: true },
          {
            projection: {
              name: 1,
              email: 1,
              company: 1,
              title: 1,
              branch: 1,
              degree: 1,
              gradYear: 1,
            },
          },
        )
        .sort({ createdAt: -1 })
        .toArray(),
      db.collection("VerifiedAlumni").find().toArray(),
      db
        .collection("Contact")
        .find({ resolved: { $ne: true } })
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray(),
      db
        .collection("posts")
        .find({}, { projection: { name: 1, title: 1, body: 1, hidden: 1 } })
        .sort({ created: -1 })
        .limit(200)
        .toArray(),
    ]);
    const approved = new Set(verified.map((v) => String(v._id)));
    return respond({
      alumni: alumni.map((a) => ({
        ...a,
        verified: approved.has(String(a._id)),
      })),
      contact,
      posts,
    });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req) {
  try {
    const { db, user } = await requireAdmin(req);
    const { id, action } = z
      .object({
        id: z.string().min(1).max(50),
        action: z.enum(["verify", "revoke", "resolve", "hide", "restore"]),
      })
      .parse(await bodyFor(req));
    const audit = { by: user._id, at: new Date() };
    if (action === "hide" || action === "restore") {
      const result = await db
        .collection("posts")
        .updateOne(
          { _id: id },
          { $set: { moderated: audit, hidden: action === "hide" } },
        );
      check(result.matchedCount);
    } else {
      check(ObjectId.isValid(id));
      const _id = new ObjectId(id);
      if (action === "resolve") {
        await db
          .collection("Contact")
          .updateOne({ _id }, { $set: { resolved: true, closed: audit } });
      } else {
        check(
          await db.collection("AlumniData").findOne({ _id, onboarded: true }),
        );
        const list = db.collection("VerifiedAlumni");
        if (action === "verify")
          await list.updateOne(
            { _id },
            { $set: { verifiedAt: audit.at, by: audit.by } },
            { upsert: true },
          );
        else await list.deleteOne({ _id });
      }
    }
    return respond({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
