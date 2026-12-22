// Signed-out release checks only. Never read .env, send cookies or create accounts.
import { strict as assert } from "node:assert";

export async function checkDeployment(value, request = fetch) {
  if (!URL.canParse(value))
    throw new Error("Supply the HTTPS origin of your deployed service.");
  const url = new URL(value);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    !(url.protocol === "https:" || (local && url.protocol === "http:"))
  ) {
    throw new Error("Use a plain HTTPS origin or loopback HTTP address.");
  }
  async function get(path, status = 200) {
    const response = await request(url.origin + path, {
      redirect: "error",
      credentials: "omit",
      cache: "no-store",
      signal: AbortSignal.timeout(90000),
    });
    assert.equal(
      response.status,
      status,
      path + " returned HTTP " + response.status,
    );
    if (path === "/") {
      assert.ok(
        (await response.text()).includes("MentorConnect | Campus mentorship"),
        "Unexpected home page",
      );
      return;
    }
    assert.ok(
      response.headers.get("cache-control")?.includes("no-store"),
      "Missing no-store header for " + path,
    );
    return response.json();
  }
  await get("/");
  assert.ok(
    (await get("/api/health")).ready === true,
    "Database readiness failed",
  );
  const state = await get("/api/workspace");
  assert.ok(
    state.configured === true && state.me === null,
    "Unexpected signed-out workspace",
  );
  assert.ok(
    state.invite === true || state.verifyEmail === true,
    "Open student registration. Configure an invite or verified college email domains before sharing.",
  );
  await get("/api/matches", 401);
  const { invite, verifyEmail, recovery, coach } = state;
  return { invite, verifyEmail, recovery, coach };
}

if (import.meta.main) {
  try {
    const result = await checkDeployment(process.argv[2]);
    console.log(
      "Home page and MongoDB ready. Signed-out access checks passed.",
    );
    console.log("Campus invite", result.invite ? "enabled" : "disabled");
    console.log(
      "Student email verification",
      result.verifyEmail ? "enabled" : "disabled",
    );
    for (const [label, flag] of [
      ["Password recovery", result.recovery],
      ["Opt-in AI coaching", result.coach],
    ]) {
      console.log(
        label,
        flag === undefined ? "unknown" : flag ? "configured" : "off",
      );
    }
    console.log("Settings only. Test delivery and coaching separately.");
  } catch (error) {
    console.error("Deployment check failed.", error.message);
    process.exitCode = 1;
  }
}
