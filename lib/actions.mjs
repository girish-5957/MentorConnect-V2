import { z } from "zod";
export const note = z.string().trim().min(1).max(2000);
export const short = z.string().trim().min(1).max(100);
export const interests = z
  .string()
  .max(300)
  .transform((text) => [
    ...new Set(
      text
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  ])
  .pipe(z.array(z.string().max(40)).min(1).max(10));
export const profile = z.object({
  name: short,
  title: short,
  skills: interests,
  bio: z.string().trim().max(600),
  company: z.string().trim().max(80).optional(),
  years: z.coerce.number().int().min(0).max(65).optional(),
});
export class Invalid extends Error {}
export function check(test, msg = "That action is unavailable.") {
  if (!test) throw new Invalid(msg);
}
export function toggle(values, id) {
  return values.includes(id) ? values.filter((v) => v !== id) : [...values, id];
}
export const isOpen = (s) => ["accepted", "pending"].includes(s.status);
export const unread = (s, me) =>
  s.messages.filter((m) => m.from !== me.id && m.at > (s.read[me.id] || 0))
    .length;
export const otherName = (s, me) =>
  s.student === me.id ? s.mentorName : s.studentName;

// Returns one write against a scoped snapshot. Both the sandbox and MongoDB
// adapters use these rules. IDs, roles, verification and authors are server-owned.
export function change(state, input, id, now = Date.now()) {
  const { me, mentors, posts, sessions } = state;
  const key = input.id;
  const action = input.action;
  const mine = (fields) => ({ bucket: "me", fields });
  const insert = (bucket, fields) => ({
    bucket,
    insert: true,
    fields: { id, updated: now, ...fields },
  });
  const edit = (bucket, record, fields) => ({
    bucket,
    record,
    fields: { ...fields, updated: now },
  });
  if (action === "profile") {
    const fields = profile.parse(input);
    if (me.verified)
      check(
        fields.name === me.name,
        "Contact your coordinator before changing a verified name.",
      );
    if (me.role === "mentor")
      check(
        fields.company && fields.years != null,
        "Enter your company and experience.",
      );
    return mine(fields);
  }
  if (action === "seen") return mine({ seen: now });
  if (action === "save") {
    check(mentors.some((m) => m.id === key) || posts.some((p) => p.id === key));
    return mine({ saved: toggle(me.saved, key) });
  }
  if (action === "goal") {
    check(me.goals.length < 30, "Remove a goal before adding another.");
    return mine({
      goals: [
        ...me.goals,
        { id, title: short.parse(input.title), done: false },
      ],
    });
  }
  if (action === "complete" || action === "remove") {
    check(me.goals.some((g) => g.id === key));
    return mine({
      goals:
        action === "remove"
          ? me.goals.filter((g) => g.id !== key)
          : me.goals.map((g) => (g.id === key ? { ...g, done: !g.done } : g)),
    });
  }
  check(
    me.role === "student" || me.verified,
    "Your alumni profile is awaiting college verification.",
  );
  if (action === "request") {
    const mentor = mentors.find((m) => m.id === key && m.verified);
    check(mentor && me.role === "student");
    const when = z
      .number()
      .int()
      .min(now + 60000)
      .max(now + 180 * 86400000)
      .parse(input.when);
    check(
      !sessions.some((s) => isOpen(s) && Math.abs(s.when - when) < 1800000),
      "This time overlaps another session.",
    );
    return insert("sessions", {
      student: me.id,
      studentName: me.name,
      mentor: mentor.id,
      mentorName: mentor.name,
      title: short.parse(input.title),
      when,
      status: "pending",
      messages: [],
      read: {},
    });
  }
  if (action === "publish") {
    const kind = z
      .enum(["questions", "interviews", "hackathons"])
      .parse(input.kind);
    check(
      kind !== "interviews" || me.verified,
      "Only verified alumni can share interviews.",
    );
    return insert("posts", {
      coachAllowed: input.coachAllowed === "on",
      title: short.parse(input.title),
      body: note.parse(input.body),
      kind,
      author: me.id,
      name: me.name,
      created: now,
      replies: [],
      votes: [],
      members: [],
    });
  }
  if (["vote", "reply", "join"].includes(action)) {
    const p = posts.find((p) => p.id === key);
    check(p);
    if (action === "vote")
      return edit("posts", p, { votes: toggle(p.votes, me.id) });
    if (action === "join") {
      check(p.kind === "hackathons" && p.author !== me.id);
      const members = p.members.some((m) => m.id === me.id)
        ? p.members.filter((m) => m.id !== me.id)
        : [...p.members, { name: me.name, id: me.id }];
      return edit("posts", p, { members });
    }
    check(p.replies.length < 300, "This conversation is full.");
    return edit("posts", p, {
      replies: [
        ...p.replies,
        { name: me.name, author: me.id, body: note.parse(input.body), at: now },
      ],
    });
  }
  const s = sessions.find(
    (s) => s.id === key && [s.mentor, s.student].includes(me.id),
  );
  check(s);
  const update = (fields) => edit("sessions", s, fields);
  if (action === "read")
    return {
      bucket: "sessions",
      record: s,
      fields: { read: { ...s.read, [me.id]: now } },
    };
  if (action === "message") {
    check(
      s.status === "accepted" && s.messages.length < 1000,
      "This chat is closed.",
    );
    return update({
      messages: [
        ...s.messages,
        { from: me.id, body: note.parse(input.body), at: now },
      ],
    });
  }
  if (action === "cancel") {
    check(isOpen(s));
    return update({ status: "cancelled" });
  }
  if (action === "accept" || action === "decline") {
    check(s.mentor === me.id && s.status === "pending");
    if (action === "accept") {
      check(s.when > now, "This time has passed. Please decline the request.");
      check(
        !sessions.some(
          (x) => x.status === "accepted" && Math.abs(x.when - s.when) < 1800000,
        ),
        "You already have a session at this time.",
      );
    }
    return update({ status: action === "accept" ? "accepted" : "declined" });
  }
  throw new Invalid("Unknown action.");
}
export function applyLocal(state, op) {
  const { bucket, fields, record, insert } = op;
  return {
    ...state,
    [bucket]:
      bucket === "me"
        ? { ...state.me, ...fields }
        : insert
          ? [fields, ...state[bucket]]
          : state[bucket].map((item) =>
              item.id === record.id ? { ...item, ...fields } : item,
            ),
  };
}
