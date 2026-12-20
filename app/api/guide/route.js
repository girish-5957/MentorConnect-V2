import { bodyFor, identity, snapshot, respond, failure } from "@/lib/mongodb";
import { sample } from "@/lib/sample.mjs";
import { check } from "@/lib/actions.mjs";
import { guide } from "@/lib/guide.mjs";
import { z } from "zod";
export async function POST(req) {
  try {
    const input = await bodyFor(req, 20);
    const query = z.string().trim().min(3).max(400).parse(input.query);
    const auth = await identity(req);
    check(auth || input.demo === true, "Please sign in again.");
    const { mentors, posts } = auth ? await snapshot(auth) : sample();
    const generate =
      !!auth && input.generate === true && process.env.ENABLE_COACH === "true";
    if (generate)
      check(
        !/(@|https?:|\d{8,})/.test(query),
        "Remove personal details and links first.",
      );
    return respond(await guide({ query, mentors, posts, generate }));
  } catch (e) {
    return failure(e);
  }
}
