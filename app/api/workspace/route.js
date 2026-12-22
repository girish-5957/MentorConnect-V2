import { mailConfigured, recoveryOrigin } from "@/lib/account-mail.mjs";
import { domains } from "@/lib/campus.mjs";
import {
  identity,
  snapshot,
  persist,
  bodyFor,
  respond,
  failure,
  configured,
  coachConfigured,
} from "@/lib/mongodb";
import { change, check } from "@/lib/actions.mjs";

export async function GET(req) {
  try {
    const auth = await identity(req);
    return respond({
      ...(auth
        ? await snapshot(auth)
        : {
            me: null,
            configured: configured(),
            invite: !!process.env.CAMPUS_INVITE,
            recovery: mailConfigured() && !!recoveryOrigin(),
            coach: coachConfigured(),
          }),
      verifyEmail: !!domains().length,
    });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req) {
  try {
    const input = await bodyFor(req, 120);
    const auth = await identity(req);
    check(auth, "Please sign in again.");
    const state = await snapshot(auth, input.id);
    const op = change(state, input, crypto.randomUUID());
    await persist(auth, op);
    return respond({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
