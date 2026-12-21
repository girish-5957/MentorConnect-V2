import { parseProfile, fold, filtersSchema } from "./profile.mjs";
import { z } from "zod";
export const note = z.string().trim().min(1).max(2000);
export const short = z.string().trim().min(1).max(100);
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

// One write against an authenticated snapshot. IDs, roles, verification and authors are server-owned.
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
    const fields = parseProfile(input, me.role);
    if (me.verified && me.onboarded)
      check(
        ["name", "branch", "degree", "gradYear"].every(
          (k) => fields[k] === me[k],
        ),
        "A coordinator must review changes to verified academic details.",
      );
    return mine(fields);
  }
  check(me.onboarded, "Complete your profile before continuing.");
  if (action === "availability") {
    check(me.role === "mentor");
    return mine({ accepting: z.boolean().parse(input.accepting) });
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
  if (action === "saveSearch") {
    check(me.searches.length < 10, "Remove a search before saving another.");
    const filters = filtersSchema.parse(input.filters);
    const active = Object.fromEntries(
      Object.entries(filters).filter(
        ([k, v]) => k !== "page" && v !== false && v !== "",
      ),
    );
    const name = z.string().trim().min(1).max(60).parse(input.name);
    check(
      !me.searches.some((search) => fold(search.name) === fold(name)),
      "Choose a different search name.",
    );
    return mine({ searches: [{ id, name, filters: active }, ...me.searches] });
  }
  if (action === "removeSearch") {
    check(me.searches.some((search) => search.id === key));
    return mine({
      searches: me.searches.filter((search) => search.id !== key),
    });
  }
  if (action === "request") {
    const mentor = mentors.find((m) => m.id === key && m.verified);
    check(
      mentor?.onboarded && mentor.accepting && me.role === "student",
      "This mentor is no longer accepting requests.",
    );
    check(
      mentor.types.includes(input.service) && mentor.modes.includes(input.mode),
      "Choose a service and meeting mode offered by this mentor.",
    );
    const when = z
      .number()
      .int()
      .min(now + 60000)
      .max(now + 180 * 86400000)
      .transform((ms) => Math.ceil(ms / 60000) * 60000)
      .parse(input.when);
    check(
      !sessions.some((s) => isOpen(s) && Math.abs(s.when - when) < 1800000),
      "This time overlaps another session.",
    );
    return insert("sessions", {
      student: me.id,
      studentName: me.name,
      service: input.service,
      mode: input.mode,
      studentSummary: [me.branch, me.title, me.desiredSkills.join(", ")]
        .filter(Boolean)
        .join(" · "),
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
  if (["review", "refer", "confirmReferral"].includes(action)) {
    check(
      s.status === "accepted" && s.when + 1800000 <= now,
      "Feedback is available after the session.",
    );
    if (action === "review") {
      check(
        me.id === s.student && !s.rating,
        "Only the attending student can rate a session once.",
      );
      return update({
        rating: z.number().int().min(1).max(5).parse(input.rating),
      });
    }
    if (action === "refer") {
      check(me.id === s.mentor && !s.referralAt && me.company);
      return update({
        referralAt: now,
        referralEmployer: fold(me.company),
        referralCompany: me.company,
      });
    }
    check(me.id === s.student && s.referralAt && !s.referralConfirmedAt);
    return update({ referralConfirmedAt: now });
  }
  if (action === "cancel") {
    check(s.when + 1800000 > now, "Past sessions cannot be cancelled.");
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
    return update({
      respondedAt: now,
      status: action === "accept" ? "accepted" : "declined",
    });
  }
  throw new Invalid("Unknown action.");
}
