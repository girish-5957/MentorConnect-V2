import { fold, splitTags, filterFields } from "./profile.mjs";

const same = (a, b) => !!a && fold(a) === fold(b);
const has = (arr, term) => arr.some((v) => same(v, term));
const overlap = (a, b) => a.filter((v) => has(b, v));
const contains = (s, v) => fold(s).includes(fold(v));
const roles = [
  [
    "product management",
    "product manager",
    "technical program manager",
    "product owner",
    "product lead",
  ],
  ["frontend", "front end", "front-end", "react developer", "ui engineer"],
  [
    "data science",
    "machine learning",
    "data scientist",
    "ml engineer",
    "artificial intelligence",
  ],
  ["devops", "site reliability", "cloud engineer", "platform engineer"],
  ["ux design", "ui/ux", "product designer", "user experience"],
];
function family(text) {
  return roles.find((group) => group.some((term) => contains(text, term)));
}
export const expertise = (m) =>
  [
    m.title,
    m.industry,
    m.skills.join(", "),
    m.projects,
    m.types.join(", "),
    m.bio,
  ]
    .filter(Boolean)
    .join(". ");
export function studentGoal(me) {
  return [
    me.title,
    me.desiredSkills.join(", "),
    me.bio,
    me.projects,
    me.types.join(", "),
    me.industry,
  ]
    .filter(Boolean)
    .join(". ");
}
export function signals(me, m) {
  const gaps = me.desiredSkills.filter((skill) => !has(me.skills, skill));
  return {
    gaps,
    teaches: overlap(gaps, m.skills),
    common: overlap(me.interests, m.interests),
    types: overlap(me.types, m.types),
    modes: overlap(me.modes, m.modes),
  };
}
export function eligible(me, m, f) {
  if (!m.verified || !m.onboarded || !m.accepting || m.id === me.id)
    return false;
  if (Object.keys(filterFields).some((k) => f[k] && !same(m[k], f[k])))
    return false;
  if (
    (f.year && m.gradYear !== f.year) ||
    m.years < f.minYears ||
    m.years > f.maxYears
  )
    return false;
  if (f.skills && !splitTags(f.skills).every((v) => has(m.skills, v)))
    return false;
  if (f.interest && !has(m.interests, f.interest)) return false;
  if (f.project && !contains(m.projects, f.project)) return false;
  if (
    f.keyword &&
    !contains([m.name, m.company, expertise(m)].join(" "), f.keyword)
  )
    return false;
  if (
    (f.service && !m.types.includes(f.service)) ||
    (f.mode && !m.modes.includes(f.mode)) ||
    (f.inPerson && !m.modes.includes("In person"))
  )
    return false;
  if (
    (f.active && !m.active) ||
    (f.prompt && !(m.responseRate > 80)) ||
    (f.referrals && !m.referrals)
  )
    return false;
  if (
    (f.minRating && !(m.rating >= f.minRating)) ||
    (f.endorsed && !m.endorsements.includes(f.endorsed))
  )
    return false;
  const s = signals(me, m);
  return (!f.gap || s.teaches.length > 0) && (!f.shared || s.common.length > 0);
}

// Keep evidenced reasons separate from the internal relevance score.
export function rank(me, m, query, semantic) {
  const { gaps, teaches, common, types, modes } = signals(me, m);
  // A new question can be unrelated to the student's longer-term plan.
  // Keep context as a tie breaker instead of rewarding the old goal twice.
  const focus = fold(query);
  const context = focus ? 0.25 : 1;
  const words = (s) =>
    " " +
    fold(s)
      .replace(/[^\p{L}\p{N}+#]+/gu, " ")
      .trim() +
    " ";
  const text = words(query);
  const mentioned = (v) => !!v && text.includes(words(v));
  const stated = m.skills.filter(mentioned);
  const familyMatch = family(query || me.title);
  const reasons = [];
  let score =
    semantic * (focus ? 0.86 : 0.6) +
    context *
      (Math.min(1, m.years / 8) * 0.035 +
        ((m.rating || 0) / 5) * 0.025 +
        ((m.responseRate || 0) / 100) * 0.02);
  if (stated.length) {
    score += 0.13;
    reasons.push("Expertise in " + stated.slice(0, 3).join(", "));
  }
  if (
    (familyMatch && familyMatch === family(m.title)) ||
    mentioned(m.title) ||
    (!focus && same(me.title, m.title))
  ) {
    score += 0.1;
    reasons.push("Related role: " + m.title);
  }
  if (mentioned(m.company) || same(me.company, m.company)) {
    score += 0.08 * (mentioned(m.company) ? 1 : context);
    reasons.push("Works at " + m.company);
  }
  if (teaches.length) {
    score += (context * 0.13 * teaches.length) / gaps.length;
    reasons.push("Can teach " + teaches.slice(0, 3).join(", "));
  }
  if (focus && !stated.length && !mentioned(m.title) && !familyMatch) {
    reasons.unshift(m.title + " · " + m.skills.slice(0, 2).join(", "));
  }
  if (same(me.branch, m.branch)) {
    score += context * 0.035;
    reasons.push("Same branch: " + m.branch);
  }
  if (same(me.industry, m.industry)) score += context * 0.035;
  if (common.length) {
    score += context * 0.04;
    reasons.push("Shared interest: " + common[0]);
  }
  if (
    same(me.city, m.city) &&
    same(me.country, m.country) &&
    modes.includes("In person")
  ) {
    score += context * 0.03;
    reasons.push("Can meet in " + m.city);
  }
  if (types.length) {
    score += context * 0.05;
    reasons.push("Offers " + types[0].toLowerCase());
  }
  if (modes.length) score += context * 0.025;
  if (!reasons.length)
    reasons.push(m.title + " · " + m.skills.slice(0, 2).join(", "));
  return { score, reasons };
}
