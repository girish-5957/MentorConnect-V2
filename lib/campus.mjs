import { createHmac, randomInt } from "node:crypto";
import { check } from "./actions.mjs";
export const domains = () =>
  (process.env.STUDENT_EMAIL_DOMAINS || "")
    .toLowerCase()
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
export function codeHash(email, code, key) {
  return createHmac("sha256", key)
    .update(email + "|" + code)
    .digest("hex");
}
export async function issueCode(db, email, send, key) {
  const code = String(randomInt(10000000, 100000000));
  const codes = db.collection("CampusCodes");
  const now = Date.now();
  const previous = await codes.findOne({ _id: email });
  check(
    !previous || previous.sent < now - 60000,
    "Wait a minute before requesting another code.",
  );
  await codes.updateOne(
    { _id: email },
    {
      $set: {
        hash: codeHash(email, code, key),
        sent: now,
        expires: new Date(now + 600000),
        attempts: 0,
      },
    },
    { upsert: true },
  );
  await send(code);
}
export async function consumeCode(db, email, code, key) {
  const codes = db.collection("CampusCodes");
  const valid = {
    _id: email,
    expires: { $gt: new Date() },
    attempts: { $lt: 5 },
  };
  const message =
    "Invalid or expired college email code. Request a fresh code.";
  check(typeof code === "string" && /^\d{8}$/.test(code), message);
  const result = await codes.deleteOne({
    ...valid,
    hash: codeHash(email, code, key),
  });
  if (!result.deletedCount) {
    await codes.updateOne(valid, { $inc: { attempts: 1 } });
    check(false, message);
  }
}
