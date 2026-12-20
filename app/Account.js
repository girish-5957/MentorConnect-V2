import { useState } from "react";
import { ArrowLeft, Send } from "lucide-react";
import { useApp, Brand, Field, values, Avatar } from "./ui";
function ProfileFields({ user = {}, mentor }) {
  return (
    <>
      <Field
        name="name"
        label="Full name"
        autoComplete="name"
        defaultValue={user.name}
      />
      <Field
        name="title"
        label={mentor ? "Professional role" : "Course or major"}
        defaultValue={user.title}
      />
      {mentor && (
        <div className="inline">
          <Field
            name="company"
            label="Company"
            maxLength={80}
            defaultValue={user.company}
          />
          <Field
            type="number"
            name="years"
            label="Years of experience"
            min="0"
            max="65"
            defaultValue={user.years}
          />
        </div>
      )}
      <Field
        name="skills"
        label={
          mentor ? "Expertise (comma-separated)" : "Interests (comma-separated)"
        }
        maxLength={300}
        defaultValue={user.skills?.join(", ")}
        placeholder="React, UI/UX, Python"
      />
      <Field
        name="bio"
        area
        label={mentor ? "How can you help?" : "Career goals (optional)"}
        maxLength={600}
        required={mentor}
        defaultValue={user.bio}
      />
    </>
  );
}
export function Account() {
  const {
    state: { verifyEmail, configured },
    page,
    account,
    go,
    busy,
    error,
  } = useApp();
  const [role, set] = useState(
    new URLSearchParams(window.location.search).get("role") === "mentor"
      ? "mentor"
      : "student",
  );
  const [title, action, cta] = {
    login: ["Welcome back", "login", "Sign in"],
    registration: ["Join MentorConnect", "register", "Create account"],
    forgotPassword: ["Forgot password?", "forgot", "Send reset link"],
    resetPassword: ["Choose a new password", "reset", "Reset password"],
  }[page];
  if (configured === false)
    return (
      <div className="auth">
        <div className="card block">
          <Brand />
          <h2>Explore the public demo</h2>
          <p>
            Campus sign-in and registration are closed for this demo. Try
            matching, practice interviews and sample sessions without creating
            an account.
          </p>
          <button className="primary" onClick={() => go("")}>
            Explore MentorConnect
          </button>
        </div>
      </div>
    );
  const register = action === "register";
  function submit(e) {
    e.preventDefault();
    account(
      {
        ...values(e),
        role,
        action,
        token: new URLSearchParams(location.search).get("token"),
      },
      action === "reset" ? "login" : "",
    );
  }
  return (
    <div className="auth">
      <div className="card block">
        <button onClick={() => go("")}>
          <Brand />
        </button>
        <h2>{title}</h2>
        <form onSubmit={submit} className="stack">
          {action !== "reset" && (
            <>
              <div className="tabs">
                {["student", "mentor"].map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={r === role}
                    onClick={() => set(r)}
                  >
                    {r === "student" ? "Student" : "Alumni mentor"}
                  </button>
                ))}
              </div>
              <Field
                type="email"
                label="Email"
                name="email"
                autoComplete="email"
                maxLength={254}
              />
              {register && role === "student" && verifyEmail && (
                <div className="inline">
                  <Field
                    label="College email code"
                    name="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={8}
                  />
                  <button
                    className="soft"
                    type="button"
                    disabled={busy}
                    onClick={(e) =>
                      account({
                        role,
                        action: "code",
                        email: e.currentTarget.form.elements.email.value,
                      })
                    }
                  >
                    Send code
                  </button>
                </div>
              )}
            </>
          )}
          {action !== "forgot" && (
            <Field
              type="password"
              name="password"
              label="Password"
              autoComplete={
                action === "login" ? "current-password" : "new-password"
              }
              minLength={action === "login" ? 1 : 8}
              placeholder={
                action === "login" ? "Your password" : "At least 8 characters"
              }
            />
          )}
          {register && (
            <>
              <ProfileFields mentor={role === "mentor"} />
              <Field
                label="Campus invite code (if required)"
                name="invite"
                required={false}
              />
              {role === "mentor" && (
                <p>
                  College staff must verify alumni before profiles appear in the
                  directory.
                </p>
              )}
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {cta}
          </button>
        </form>
        <div className="accountLinks">
          {action === "login" ? (
            <>
              <button onClick={() => go("forgotPassword?role=" + role)}>
                Forgot password?
              </button>
              <button onClick={() => go("registration?role=" + role)}>
                Create account
              </button>
            </>
          ) : (
            <button onClick={() => go("login?role=" + role)}>
              Back to sign in
            </button>
          )}
        </div>
        <button className="link" onClick={() => go("")}>
          <ArrowLeft size={15} /> Back to workspace
        </button>
      </div>
    </div>
  );
}
export function SettingsPage() {
  const {
    state: { me, demo, configured },
    act,
    go,
    busy,
  } = useApp();
  return (
    <section className="card block">
      <div className="inline">
        <Avatar person={me} size={65} />
        <div>
          <h2>My profile</h2>
          <p>{me.email || "Demo profile · saved on this device"}</p>
        </div>
      </div>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          act({ ...values(e), action: "profile" }, "Profile updated");
        }}
      >
        <ProfileFields user={me} mentor={me.role === "mentor"} />
        <button disabled={busy} className="primary">
          Save changes
        </button>
      </form>
      {demo && configured && (
        <button className="link" onClick={() => go("registration")}>
          Create a campus account
        </button>
      )}
    </section>
  );
}
export function Contact() {
  const {
    account,
    state: { me, demo, configured },
    busy,
    error,
  } = useApp();
  const report = new URLSearchParams(window.location.search).get("report");
  async function send(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await account({ action: "contact", ...values(e) })) form.reset();
  }
  return (
    <div className="split">
      <section className="card block">
        {configured === false ? (
          <>
            <h2>About this demo</h2>
            <p>
              Try AI matching with a sample goal like “Prepare for a frontend
              interview”. Your demo activity stays in this browser. Matching
              sends the goal to the app server, so leave out personal details.
            </p>
            <p>
              This demo uses fictional profiles. Campus registration, reports
              and contact requests are unavailable here.
            </p>
          </>
        ) : (
          <>
            <h2>{report ? "Report a post" : "Contact the campus team"}</h2>
            <p>
              Get help with verification, share feedback or report a safety
              concern. Do not include passwords.
            </p>
            <form className="stack" onSubmit={send}>
              <Field
                name="name"
                label="Your name"
                defaultValue={demo ? "" : me.name}
              />
              <Field
                name="email"
                type="email"
                label="Your email"
                defaultValue={me.email}
              />
              <Field
                name="message"
                area
                rows={6}
                label="Message"
                defaultValue={report ? "Post " + report + " — " : ""}
              />
              {error && <p role="alert">{error}</p>}
              <button className="primary" disabled={busy}>
                <Send size={17} />
                Send message
              </button>
            </form>
          </>
        )}
      </section>
      <section className="card block">
        <h2>Frequently asked questions</h2>
        {[
          [
            "How are alumni verified?",
            "Campus staff check your registration against college records before listing your profile. Include your graduation year and department when contacting them.",
          ],
          [
            "Where do sessions take place?",
            "After acceptance, use private chat to arrange an online call or a meeting in a public campus space.",
          ],
          [
            "Can I ask for project guidance?",
            "Yes. Start a team in Hackathons or request a mentoring session with your project topic.",
          ],
          [
            "What happens in demo mode?",
            "Profiles and activity are fictional. Changes stay in your browser.",
          ],
        ].map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
