import { z } from "zod";

export const services = [
  "Resume review",
  "Mock interview",
  "Career roadmap",
  "General advice",
  "Project guidance",
  "Hackathon prep",
  "Academic guidance",
];
export const channels = ["Virtual coffee", "Email", "Chat", "In person"];
export const degrees = ["UG", "PG", "PhD", "Diploma", "Other"];
export const fold = (value) =>
  String(value ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
export const splitTags = (text) => [
  ...new Map(
    text
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean)
      .map((v) => [fold(v), v]),
  ).values(),
];
const tags = z
  .string()
  .max(500)
  .transform(splitTags)
  .pipe(z.array(z.string().max(50)).max(15));
const optionalLine = z.string().trim().max(100).default("");
const line = z.string().trim().min(1).max(100);
const academic = z.object({
  name: line,
  branch: line,
  degree: z.enum(degrees),
  gradYear: z.coerce
    .number()
    .int()
    .min(1950)
    .max(new Date().getFullYear() + 10),
  title: line,
  industry: optionalLine,
  company: optionalLine,
  city: optionalLine,
  country: optionalLine,
  skills: tags.refine((items) => items.length > 0, "Enter at least one skill."),
  interests: tags.default([]),
  projects: z.string().trim().max(500).default(""),
  bio: z.string().trim().min(5).max(600),
  types: z
    .array(z.enum(services))
    .min(1)
    .max(services.length)
    .transform((list) => [...new Set(list)]),
  modes: z
    .array(z.enum(channels))
    .min(1)
    .max(channels.length)
    .transform((list) => [...new Set(list)]),
});
const schemas = {
  student: academic.extend({ desiredSkills: tags.default([]) }),
  mentor: academic.extend({
    company: line,
    industry: line,
    years: z.coerce.number().int().min(0).max(65),
    accepting: z.boolean(),
    gradYear: z.coerce.number().int().min(1950).max(new Date().getFullYear()),
  }),
};
export function parseProfile(input, role) {
  const data = schemas[role].parse(input);
  if (data.modes.includes("In person") && (!data.city || !data.country))
    throw new z.ZodError([
      {
        path: ["city"],
        code: "custom",
        message: "In-person meetings require a city and country.",
      },
    ]);
  return { ...data, onboarded: true };
}
export const filterFields = {
  branch: "Branch",
  degree: "Degree",
  company: "Company",
  title: "Job title",
  industry: "Industry",
  city: "City",
  country: "Country",
};
export const filtersSchema = z
  .object({
    ...Object.fromEntries(
      [
        ...Object.keys(filterFields),
        "keyword",
        "project",
        "skills",
        "interest",
      ].map((k) => [k, optionalLine]),
    ),
    query: z.string().trim().max(400).default(""),
    year: z.coerce.number().int().min(1950).max(2100).optional(),
    minYears: z.coerce.number().int().min(0).max(65).optional(),
    maxYears: z.coerce.number().int().min(0).max(65).optional(),
    service: z.enum(services).optional(),
    mode: z.enum(channels).optional(),
    endorsed: z.enum(services).optional(),
    minRating: z.coerce.number().min(1).max(5).optional(),
    ...Object.fromEntries(
      ["gap", "referrals", "shared", "active", "prompt", "inPerson"].map(
        (k) => [k, z.boolean().default(false)],
      ),
    ),
    sort: z
      .enum(["match", "experience", "rating", "referrals"])
      .default("match"),
    page: z.number().int().min(1).max(100000).default(1),
  })
  .strict()
  .refine(
    (f) => f.maxYears == null || f.minYears == null || f.minYears <= f.maxYears,
    "Check the experience range.",
  );

export function person(u, role, verified) {
  const strings = [
    "name",
    "branch",
    "degree",
    "company",
    "title",
    "industry",
    "bio",
    "projects",
    "city",
    "country",
  ];
  const arrays = ["skills", "modes", "types", "interests", "desiredSkills"];
  return {
    id: String(u._id),
    role,
    verified,
    onboarded: u.onboarded === true,
    ...Object.fromEntries(
      strings.map((k) => [k, typeof u[k] === "string" ? u[k] : ""]),
    ),
    ...Object.fromEntries(
      arrays.map((k) => [
        k,
        Array.isArray(u[k]) ? u[k].filter((v) => typeof v === "string") : [],
      ]),
    ),
    years: Number(u.years) || 0,
    gradYear: Number(u.gradYear) || null,
    accepting: u.accepting === true,
    active: Date.now() - Number(u.lastActive) < 7 * 86400000,
  };
}
