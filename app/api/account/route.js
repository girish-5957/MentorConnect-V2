import { domains, issueCode, consumeCode } from "@/lib/campus.mjs";
import {
  database,
  identity,
  bodyFor,
  accounts,
  respond,
  failure,
  sessionCookie,
} from "@/lib/mongodb";
import { check, note, short } from "@/lib/actions.mjs";
import { randomBytes, createHash, createHmac } from "node:crypto";
import nodemailer from "nodemailer";
import bcrypt from "bcryptjs";
import { z } from "zod";

const digest = (value) => createHash("sha256").update(value).digest("hex");
function password(text) {
  check(
    typeof text === "string" &&
      text.length >= 8 &&
      Buffer.byteLength(text) <= 72,
    "Use at least 8 characters and at most 72 bytes.",
  );
  return text;
}
export async function POST(req) {
  try {
    const input = await bodyFor(req, 20);
    const { action } = input;
    if (action === "logout") return sessionCookie(respond({ ok: true }), null);
    const db = await database();
    if (action === "contact") {
      const auth = await identity(req);
      check(auth, "Sign in before sending a request.");
      const doc = {
        name: auth.user.name,
        email: auth.user.email,
        accountId: auth.user._id,
        message: note.parse(input.message),
        createdAt: new Date(),
      };
      await db.collection("Contact").insertOne(doc);
      return respond({ ok: true });
    }
    const role = z.enum(["student", "mentor"]).parse(input.role);
    const col = db.collection(accounts(role));
    if (action === "reset") {
      const hash = await bcrypt.hash(password(input.password), 12);
      const result = await col.updateOne(
        {
          resetDigest: digest(short.parse(input.token)),
          resetUntil: { $gt: Date.now() },
        },
        {
          $set: { password: hash },
          $unset: { resetDigest: "", resetUntil: "" },
          $inc: { sessionVersion: 1 },
        },
      );
      check(result.matchedCount, "That reset link is invalid or expired.");
      return sessionCookie(respond({ ok: true }), null);
    }
    const email = z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email().max(254))
      .parse(input.email);
    // Bound repeated attempts on each address even across multiple Node instances.
    const limits = { login: 12, forgot: 3, code: 5, register: 8 };
    check(Object.hasOwn(limits, action), "Unknown account action.");
    const windowMs = 10 * 60 * 1000;
    const bucket = Math.floor(Date.now() / windowMs);
    const key = createHmac("sha256", process.env.JWT_SECRET)
      .update(JSON.stringify([role, action, email, bucket]))
      .digest("hex");
    const attempt = await db
      .collection("AuthAttempts")
      .findOneAndUpdate(
        { _id: key },
        {
          $inc: { count: 1 },
          $setOnInsert: { expires: new Date((bucket + 1) * windowMs) },
        },
        { upsert: true, returnDocument: "after" },
      );
    check(
      attempt.count <= limits[action],
      "Too many attempts for this address. Please try again in ten minutes.",
    );
    if (action === "register" || action === "code") {
      const restricted = role === "student" && domains().length > 0;
      if (restricted)
        check(
          domains().includes(email.split("@")[1]),
          "Use an approved college email address.",
        );
      if (action === "code") {
        const { EMAIL_USER, EMAIL_PASS, JWT_SECRET } = process.env;
        check(
          restricted && EMAIL_USER && EMAIL_PASS,
          "College email verification is unavailable. Contact your coordinator.",
        );
        await issueCode(
          db,
          email,
          (code) =>
            nodemailer
              .createTransport({
                service: "gmail",
                auth: { user: EMAIL_USER, pass: EMAIL_PASS },
              })
              .sendMail({
                from: EMAIL_USER,
                to: email,
                subject: "Verify your college email",
                text:
                  "Your MentorConnect verification code is " +
                  code +
                  ". It expires in 10 minutes. Never share this code.",
              }),
          JWT_SECRET,
        );
        return respond({ ok: true });
      }

      check(
        !process.env.CAMPUS_INVITE ||
          process.env.CAMPUS_INVITE === input.invite,
        "Enter a valid campus invite code.",
      );
      const fields = { name: short.parse(input.name) };
      const secret = password(input.password);
      if (restricted)
        await consumeCode(db, email, input.code, process.env.JWT_SECRET);
      const user = {
        ...fields,
        onboarded: false,
        lastActive: Date.now(),
        collegeEmailVerified: !!restricted,
        email,
        password: await bcrypt.hash(secret, 12),
        createdAt: new Date(),
      };
      await col.insertOne(user);
      return sessionCookie(respond({ ok: true }), user, role);
    }
    const user = await col.findOne({ email });
    if (action === "forgot") {
      const { EMAIL_USER, EMAIL_PASS, NEXT_PUBLIC_HOST } = process.env;
      check(
        EMAIL_USER && EMAIL_PASS && NEXT_PUBLIC_HOST,
        "Email recovery is not configured. Contact your campus coordinator.",
      );
      if (user) {
        const token = randomBytes(32).toString("hex");
        await col.updateOne(
          { _id: user._id },
          {
            $set: {
              resetDigest: digest(token),
              resetUntil: Date.now() + 900000,
            },
          },
        );
        const link = new URL("/resetPassword", NEXT_PUBLIC_HOST);
        link.search = new URLSearchParams({ token, role });
        await nodemailer
          .createTransport({
            service: "gmail",
            auth: { user: EMAIL_USER, pass: EMAIL_PASS },
          })
          .sendMail({
            from: EMAIL_USER,
            to: email,
            subject: "Reset your MentorConnect password",
            text: "This link expires in 15 minutes. " + link,
          });
      }
      return respond({ ok: true });
    }
    check(
      action === "login" &&
        user &&
        typeof input.password === "string" &&
        (await bcrypt.compare(input.password, user.password)),
      "Check your role, email and password.",
    );
    return sessionCookie(respond({ ok: true }), user, role);
  } catch (e) {
    return failure(e);
  }
}
