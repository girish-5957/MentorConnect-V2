import { bodyFor, identity, respond, failure } from "@/lib/mongodb";
import { search, suggestions } from "@/lib/search.mjs";
export async function POST(req) {
  try {
    const auth = await identity(req);
    if (!auth) return respond({ error: "Sign in to find mentors." }, 401);
    return respond(await search(auth, await bodyFor(req, 90)));
  } catch (e) {
    return failure(e);
  }
}

export async function GET(req) {
  try {
    const auth = await identity(req);
    if (!auth) return respond({ error: "Sign in to find mentors." }, 401);
    return respond(await suggestions(auth));
  } catch (e) {
    return failure(e);
  }
}
