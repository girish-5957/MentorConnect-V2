import { bodyFor, identity, snapshot, respond, failure } from "@/lib/mongodb";
import { search } from "@/lib/search.mjs";
import { check } from "@/lib/actions.mjs";
import { guide } from "@/lib/guide.mjs";
import { z } from "zod";
export async function POST(req) {
  try {
    const auth = await identity(req);
    if (!auth) return respond({ error: "Sign in to use matching." }, 401);
    const input = await bodyFor(req, 20);
    const query = z.string().trim().min(3).max(400).parse(input.query);
    const { results } = await search(auth, { query }, 4);
    const { posts } = await snapshot(auth);
    const generate =
      input.generate === true && process.env.ENABLE_COACH === "true";
    if (generate)
      check(
        !/(@|https?:|\d{8,})/.test(query),
        "Remove personal details and links first.",
      );
    const resources = await guide({ query, mentors: [], posts, generate });
    return respond({ ...resources, matches: results });
  } catch (e) {
    return failure(e);
  }
}
