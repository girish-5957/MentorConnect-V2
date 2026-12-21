import { useState } from "react";
import {
  GraduationCap,
  BriefcaseBusiness,
  Send,
  ArrowRight,
  ArrowLeft,
  LockKeyhole,
  Mail,
  Eye,
  EyeOff,
  LogOut,
  UserRound,
  Check,
} from "lucide-react";
import { services, channels, degrees } from "@/lib/profile.mjs";
import { Brand, useApp, values, Field } from "./ui";

export function Account() {
  const { page, go, busy, account, state, error, setError } = useApp();
  const params = new URLSearchParams(window.location.search);
  const [role, setRole] = useState(
    params.get("role") === "mentor" ? "mentor" : "student",
  );
  const [show, toggle] = useState(false);
  const register = page === "registration",
    forgot = page === "forgotPassword",
    reset = page === "resetPassword";
  const login = !register && !forgot && !reset;
  const verify = register && role === "student" && state.verifyEmail;
  const action = register
    ? "register"
    : forgot
      ? "forgot"
      : reset
        ? "reset"
        : "login";
  const submit = async (e) => {
    e.preventDefault();
    const data = values(e);
    if ((register || reset) && data.password !== data.confirm)
      return setError("The passwords must match.");
    delete data.confirm;
    await account(
      { ...data, action, role, token: reset ? params.get("token") : undefined },
      reset ? "login" : "",
    );
  };
  const route = (dest) => go(dest + "?role=" + role);
  return (
    <main className="entry">
      <div className="welcome">
        <Brand />
        <div className="intro">
          <h1>
            {role === "student" ? (
              <>
                Find a mentor who’s <em>been in your shoes.</em>
              </>
            ) : (
              <>
                Help a student take <em>their next step.</em>
              </>
            )}
          </h1>
          <p>
            {role === "student"
              ? "Connect with alumni from your college for career advice, interview practice and project guidance."
              : "Share what you learned, review a résumé or help a student prepare for their first interview."}
          </p>
        </div>
        <div className="campusArt" aria-hidden="true" />
      </div>
      <div className="entryPane">
        <div className="credentials">
          <h2>
            {register
              ? "Create your account"
              : forgot
                ? "Forgot password?"
                : reset
                  ? "Set a new password"
                  : "Welcome back"}
          </h2>
          <p>
            {register
              ? "Choose your role to get started."
              : forgot
                ? "Select your role and enter your account email."
                : reset
                  ? "Enter a new password for your account."
                  : "Sign in to your MentorConnect account."}
          </p>
          <form className="stack" onSubmit={submit}>
            {!reset && (
              <div role="group" aria-label="Account type" className="roles">
                {["student", "mentor"].map((r) => (
                  <button
                    type="button"
                    key={r}
                    aria-pressed={role === r}
                    onClick={() => {
                      setRole(r);
                      setError("");
                    }}
                  >
                    {r === "student" ? (
                      <>
                        <GraduationCap size={20} /> Student
                      </>
                    ) : (
                      <>
                        <BriefcaseBusiness size={18} /> Alumni mentor
                      </>
                    )}
                  </button>
                ))}
              </div>
            )}
            {register && (
              <label>
                Full name
                <span className="withIcon">
                  <UserRound size={18} />
                  <input
                    autoComplete="name"
                    placeholder="Your full name"
                    maxLength={100}
                    name="name"
                    required
                  />
                </span>
              </label>
            )}
            {!reset && (
              <label>
                {verify ? "College email" : "Email address"}
                <span className="withIcon">
                  <Mail size={18} />
                  <input
                    name="email"
                    type="email"
                    maxLength={254}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                  />
                </span>
              </label>
            )}
            {register && state.invite && (
              <Field name="invite" label="Campus invite code" />
            )}
            {verify && (
              <div className="inline">
                <Field
                  label="Email verification code"
                  name="code"
                  maxLength={8}
                  pattern="[0-9]{8}"
                  autoComplete="one-time-code"
                />
                <button
                  type="button"
                  className="soft"
                  disabled={busy}
                  onClick={(e) => {
                    const { email, invite } = e.currentTarget.form.elements;
                    if (
                      email.reportValidity() &&
                      (!invite || invite.reportValidity())
                    )
                      account({
                        action: "code",
                        role,
                        email: email.value,
                        invite: invite?.value,
                      });
                  }}
                >
                  Send code
                </button>
              </div>
            )}
            {!forgot && (
              <>
                <div className="password">
                  {login && (
                    <button
                      type="button"
                      className="link"
                      onClick={() => route("forgotPassword")}
                    >
                      Forgot password?
                    </button>
                  )}
                  <label htmlFor="pass">
                    {reset ? "New password" : "Password"}
                  </label>
                  <div className="withIcon">
                    <LockKeyhole size={18} />
                    <input
                      id="pass"
                      type={show ? "text" : "password"}
                      name="password"
                      required
                      placeholder={
                        login ? "Enter your password" : "At least 8 characters"
                      }
                      minLength={login ? 1 : 8}
                      maxLength={72}
                      autoComplete={login ? "current-password" : "new-password"}
                    />
                    <button
                      className="icon"
                      type="button"
                      aria-label={show ? "Hide password" : "Show password"}
                      onClick={() => toggle(!show)}
                    >
                      {show ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                {!login && (
                  <Field
                    name="confirm"
                    label="Confirm password"
                    type={show ? "text" : "password"}
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={72}
                  />
                )}
              </>
            )}
            {error && <p role="alert">{error}</p>}
            {state.configured === false && (
              <p role="alert">
                Account services are offline. Please contact your campus
                coordinator.
              </p>
            )}
            <button
              disabled={busy || state.configured === false}
              className="primary"
            >
              {busy
                ? "Please wait…"
                : register
                  ? "Create account"
                  : forgot
                    ? "Send reset link"
                    : reset
                      ? "Update password"
                      : "Sign in"}{" "}
              <ArrowRight size={18} />
            </button>
          </form>
          <p className="switchForm">
            {login
              ? "New to MentorConnect? "
              : register
                ? "Already have an account? "
                : ""}
            <button
              className="link"
              onClick={() => route(login ? "registration" : "login")}
            >
              {login
                ? "Create an account"
                : register
                  ? "Sign in"
                  : "Back to sign in"}
            </button>
          </p>
        </div>
      </div>
    </main>
  );
}

function Choices({ name, options, title, selected }) {
  return (
    <fieldset className="multi">
      <legend>{title}</legend>
      <div>
        {options.map((v) => (
          <label key={v}>
            <input
              type="checkbox"
              name={name}
              value={v}
              defaultChecked={selected.includes(v)}
            />
            {v}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
export function SettingsPage({ onboarding = false }) {
  const {
    state: { me },
    busy,
    act,
    account,
    go,
  } = useApp();
  const mentor = me.role === "mentor",
    locked = me.verified && me.onboarded;
  const [step, setStep] = useState(0);
  const [message, setMessage] = useState("");
  const [accepting, setAccepting] = useState(me.accepting);
  const steps = [
    "Education",
    mentor ? "Experience" : "Career goals",
    "Mentorship",
  ];
  function move(n) {
    setStep(n);
    setMessage("");
    window.scrollTo(0, 0);
  }
  async function save(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const invalid = Array.from(form.elements).find(
      (f) => f.willValidate && !f.closest("[hidden]") && !f.validity.valid,
    );
    if (invalid) return invalid.reportValidity();
    if (step < 2) return move(step + 1);
    const data = new FormData(form);
    const types = data.getAll("types"),
      modes = data.getAll("modes");
    if (!types.length || !modes.length)
      return setMessage(
        "Select at least one mentorship type and meeting mode.",
      );
    if (
      modes.includes("In person") &&
      (!data.get("city").trim() || !data.get("country").trim())
    )
      return setMessage("Add your city and country for in-person meetings.");
    if (
      await act(
        {
          ...Object.fromEntries(data),
          types,
          modes,
          accepting,
          action: "profile",
        },
        onboarding ? "Profile complete" : "Profile saved",
      )
    )
      go("");
  }
  const field = (name, label, props = {}) => (
    <Field
      {...{ name, label }}
      defaultValue={
        Array.isArray(me[name]) ? me[name].join(", ") : (me[name] ?? "")
      }
      {...props}
    />
  );
  const content = (
    <form noValidate onSubmit={save} className="card block profileForm">
      <div className="steps">
        {steps.map((title, i) => (
          <span key={title} className={step >= i ? "here" : ""}>
            {i + 1}. {title}
          </span>
        ))}
      </div>
      <div>
        <h2>
          {step === 0
            ? onboarding
              ? "Tell us about yourself"
              : "Your education"
            : step === 1
              ? mentor
                ? "What can you teach?"
                : "Where are you headed?"
              : mentor
                ? "How can students reach you?"
                : "How would you like to learn?"}
        </h2>
        <p>
          {step === 0
            ? mentor
              ? "Your college will review your alumni details before you appear in searches."
              : "Your academic background helps us find alumni who took a similar path."
            : step === 1
              ? mentor
                ? "Students can search these details after verification."
                : "We use these details to recommend mentors. A request shares your branch, target role and learning interests."
              : "Pick one or more options in each group. Email sessions share both addresses after acceptance."}
        </p>
      </div>
      <div hidden={step !== 0} className="stack">
        {field("name", "Full name", { readOnly: locked, autoComplete: "name" })}
        {field("branch", "Branch or major", {
          readOnly: locked,
          placeholder: "e.g. Computer Science",
        })}
        <div className="formGrid">
          <label>
            Degree level
            <select name="degree" defaultValue={me.degree} required>
              <option value="">Select degree</option>
              {(locked ? [me.degree] : degrees).map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          {field(
            "gradYear",
            mentor ? "Graduation year" : "Expected graduation year",
            {
              readOnly: locked,
              type: "number",
              min: 1950,
              max: new Date().getFullYear() + (mentor ? 0 : 10),
              placeholder: "YYYY",
            },
          )}
        </div>
        {field("interests", "Clubs and interests (optional)", {
          placeholder: "Coding club, football, photography",
          required: false,
          maxLength: 500,
        })}
        {locked && (
          <p>Contact the coordinator to update verified academic details.</p>
        )}
      </div>
      <div hidden={step !== 1} className="stack">
        {field("title", mentor ? "Current job title" : "Target role or field", {
          placeholder: mentor
            ? "e.g. Product Owner"
            : "e.g. Product Management",
        })}
        <div className="formGrid">
          {field(
            "company",
            mentor ? "Current company" : "Target company (optional)",
            { required: mentor },
          )}
          {field(
            "industry",
            mentor ? "Industry" : "Target industry (optional)",
            { required: mentor },
          )}
        </div>
        {mentor &&
          field("years", "Years of experience", {
            type: "number",
            min: 0,
            max: 65,
          })}
        {field("skills", mentor ? "Expertise and tools" : "Current skills", {
          placeholder: "Python, AWS, data analysis",
          maxLength: 500,
        })}
        {!mentor &&
          field("desiredSkills", "Skills you want to learn (optional)", {
            required: false,
            placeholder: "SQL, machine learning, Figma",
            maxLength: 500,
          })}
        {field(
          "projects",
          mentor
            ? "Past projects (optional)"
            : "Projects you’re working on (optional)",
          { required: false, maxLength: 500 },
        )}
        {field(
          "bio",
          mentor ? "Short introduction" : "What do you need help with?",
          {
            area: true,
            rows: 3,
            minLength: 5,
            maxLength: 600,
            placeholder: mentor
              ? "Share your experience and who you can help."
              : "Tell us about your goals or an upcoming challenge.",
          },
        )}
        <p>
          Separate skills and interests with commas. Use up to 15 per field.
        </p>
      </div>
      <div hidden={step !== 2} className="stack">
        <Choices
          name="types"
          title={mentor ? "Mentorship you offer" : "What you need"}
          options={services}
          selected={me.types}
        />
        <Choices
          name="modes"
          title="Meeting modes"
          options={channels}
          selected={me.modes}
        />
        <div className="formGrid">
          {field("city", "City (optional)", { required: false })}
          {field("country", "Country (optional)", { required: false })}
        </div>
        {mentor && (
          <label className="opt">
            <input
              type="checkbox"
              checked={accepting}
              onChange={(e) => setAccepting(e.target.checked)}
            />
            Accept new mentees and show my profile in search after verification
          </label>
        )}
      </div>
      {message && <p role="alert">{message}</p>}
      <div className="stepNav">
        {step > 0 && (
          <button type="button" className="link" onClick={() => move(step - 1)}>
            <ArrowLeft size={16} />
            Back
          </button>
        )}
        <button disabled={busy} className="primary">
          {step < 2 ? (
            <>
              Continue <ArrowRight size={17} />
            </>
          ) : busy ? (
            "Saving…"
          ) : (
            <>
              <Check size={17} />
              {onboarding ? "Finish profile" : "Save profile"}
            </>
          )}
        </button>
      </div>
    </form>
  );
  return onboarding ? (
    <main className="setup">
      <div className="setupBar">
        <Brand />
        <button
          className="link"
          onClick={() => account({ action: "logout" }, "login")}
        >
          <LogOut size={16} />
          Sign out
        </button>
      </div>
      {content}
    </main>
  ) : (
    content
  );
}
export function Contact() {
  const {
    account,
    state: { me },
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
        <h2>{report ? "Report a post" : "Contact the campus team"}</h2>
        <p>
          Get help with verification, share feedback or report a safety concern.
          Do not include passwords.
        </p>
        <form className="stack" onSubmit={send}>
          <Field
            readOnly
            name="name"
            label="Your name"
            defaultValue={me.name}
          />
          <Field
            name="email"
            type="email"
            label="Your email"
            readOnly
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
            "Who can see my contact details?",
            "Your email stays out of the mentor directory. An accepted email session shares addresses with both participants.",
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
