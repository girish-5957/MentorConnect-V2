import { useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  CalendarPlus,
  MessageCircle,
  Search,
  Sparkles,
  ChevronRight,
  Check,
  Flag,
} from "lucide-react";
import { isOpen, otherName } from "@/lib/actions.mjs";
import {
  useApp,
  Avatar,
  Company,
  Verified,
  Tags,
  Save,
  DateBox,
  Field,
  Modal,
  Empty,
  PostRow,
  SessionRow,
  dayTime,
  values,
  total,
} from "./ui";
import { filterMentor, includes } from "./Pages";
import { request } from "./Workspace";

function People({ list, reasons = [] }) {
  const { open } = useApp();
  return (
    <div className="rows">
      {list.map((m, i) => (
        <button className="row" key={m.id} onClick={() => open("mentor", m.id)}>
          <Avatar person={m} />
          <span className="grow">
            <b>
              {m.name}
              <Verified />
            </b>
            <span>{reasons[i] || m.title + " · " + m.company}</span>
          </span>
          <ChevronRight size={17} />
        </button>
      ))}
    </div>
  );
}
function Find() {
  const {
    state: { mentors, posts, sessions },
  } = useApp();
  const [q, set] = useState("");
  const people = mentors.filter((m) => filterMentor(m, q)).slice(0, 6);
  const hits = posts
    .filter((p) => includes(p.title + " " + p.body, q))
    .slice(0, 8);
  const times = sessions.filter((s) =>
    includes([s.title, s.mentorName, s.studentName].join(" "), q),
  );
  return (
    <>
      <div className="filter">
        <Search size={17} />
        <input
          autoFocus
          value={q}
          onChange={(e) => set(e.target.value)}
          placeholder="Search mentors, topics and sessions"
          aria-label="Search everything"
        />
      </div>
      <People list={people} />
      {hits.map((p) => (
        <PostRow key={p.id} p={p} compact />
      ))}
      {times.map((s) => (
        <SessionRow s={s} key={s.id} />
      ))}
      {!people.length && !hits.length && !times.length && (
        <Empty>No results. Try a different keyword.</Empty>
      )}
    </>
  );
}
function Match() {
  const {
    state: { demo, mentors, posts, coach },
    modal,
    open,
    act,
    go,
  } = useApp();
  const [q, set] = useState(modal.id || "");
  const [result, show] = useState(null);
  const [loading, wait] = useState(false);
  const [error, fail] = useState("");
  async function submit(e) {
    e.preventDefault();
    wait(true);
    fail("");
    show(null);
    try {
      const generate = values(e).generate === "on";
      show({
        ...(await request("guide", { query: q, demo, generate })),
        generate,
      });
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  const people =
    result?.matches
      .map((row) => mentors.find((m) => m.id === row.id))
      .filter(Boolean) || [];
  const articles =
    result?.sources
      .map((id) => posts.find((p) => p.id === id))
      .filter(Boolean) || [];
  return (
    <>
      <form className="stack" onSubmit={submit}>
        <Field
          autoFocus
          area
          label="What would you like help with?"
          minLength={3}
          maxLength={400}
          value={q}
          onChange={(e) => {
            set(e.target.value);
            show(null);
          }}
          placeholder="I want to land a product design internship..."
        />
        <div className="choices">
          {[
            "System design",
            "Portfolio review",
            "Hackathon strategy",
            "Machine learning",
          ].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                set(t);
                show(null);
              }}
            >
              {t}
            </button>
          ))}
        </div>
        {coach && (
          <label className="opt">
            <input type="checkbox" name="generate" />
            Also send this goal and matching public post excerpts to OpenAI for
            coaching. Omit personal details.
          </label>
        )}
        <button className="primary" disabled={loading}>
          <Sparkles size={17} />
          {loading ? "Comparing expertise..." : "Find my matches"}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {result && (
        <div aria-live="polite">
          {result.answer && (
            <>
              <h3>AI coaching · check the sources</h3>
              <p className="body">{result.answer}</p>
              <p>{result.goal}</p>
              <button
                className="soft"
                onClick={async () => {
                  if (await act({ action: "goal", title: result.goal }))
                    go("goals");
                }}
              >
                Add to my goals
              </button>
            </>
          )}
          {result.generate && !result.answer && (
            <p>No coaching answer available. Showing local results.</p>
          )}
          <h3>Closest mentors</h3>
          <People
            list={people}
            reasons={result.matches.map((row) => row.reason)}
          />
          {!people.length && <Empty>No verified mentors yet.</Empty>}
          {articles.length > 0 && (
            <>
              <h3>Related community posts</h3>
              {articles.map((p, i) => (
                <button
                  key={p.id}
                  className="row"
                  onClick={() => open("post", p.id)}
                >
                  [{i + 1}] {p.title}
                  <ChevronRight size={17} />
                </button>
              ))}
            </>
          )}
        </div>
      )}
      <p className="muted">
        Local MiniLM embeddings compare your goal with profile descriptions and
        skills. Experience and exact skill matches help rank the results.
        {demo ? " Uses the original demo profiles and posts." : ""}
      </p>
    </>
  );
}
function Mentor({ m }) {
  const {
    state: { me, demo },
    open,
  } = useApp();
  return (
    <div className="stack">
      <div className="inline">
        <Avatar person={m} size={74} />
        <div className="identity">
          <b>
            {m.name}
            <Verified />
          </b>
          {m.title}
          <Company name={m.company} />
        </div>
        <Save id={m.id} />
      </div>
      <Tags values={m.skills} />
      <p className="body">
        {m.bio || "Available for individual career guidance."}
      </p>
      <p>
        {m.years} years of experience ·{" "}
        {demo ? "Sample profile" : "Verified alumnus"}
      </p>
      {me.role === "student" && (
        <button className="primary" onClick={() => open("request", m.id)}>
          <CalendarPlus size={18} />
          Request a session
        </button>
      )}
    </div>
  );
}
function Book({ m }) {
  const {
    act,
    busy,
    go,
    state: { demo },
  } = useApp();
  async function book(e) {
    e.preventDefault();
    const data = values(e);
    if (
      await act(
        {
          action: "request",
          id: m.id,
          title: data.title,
          when: +new Date(data.when),
        },
        "Session requested",
      )
    )
      go("sessions");
  }
  return (
    <form className="stack" onSubmit={book}>
      <strong>30 minutes with {m.name}</strong>
      <Field
        label="What would you like to discuss?"
        name="title"
        placeholder="Mock interview or project review"
      />
      <Field label="Proposed date and time" type="datetime-local" name="when" />
      <p>
        Times are in {Intl.DateTimeFormat().resolvedOptions().timeZone}. Choose
        a time within 180 days.{" "}
        {demo
          ? "Demo requests stay on this device."
          : "Chat opens once your mentor accepts."}
      </p>
      <button className="primary" disabled={busy}>
        Send request <ArrowRight size={17} />
      </button>
    </form>
  );
}
function calendar(s) {
  const stamp = (ms) =>
    new Date(ms).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const data = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//MentorConnect//EN",
    "BEGIN:VEVENT",
    "UID:" + s.id + "@mentorconnect",
    "DTSTAMP:" + stamp(Date.now()),
    "DTSTART:" + stamp(s.when),
    "DTEND:" + stamp(s.when + 1800000),
    "SUMMARY:MentorConnect session",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  return "data:text/calendar;charset=utf-8," + encodeURIComponent(data);
}
function Session({ s }) {
  const {
    now,
    state: { me },
    act,
    busy,
    close,
    go,
  } = useApp();
  const [confirm, set] = useState(false);
  async function update(action) {
    if (await act({ action, id: s.id }, "Session updated")) close();
  }
  return (
    <div className="stack">
      <div className="inline">
        <DateBox when={s.when} />
        <div>
          <strong>{s.title}</strong>
          <p>with {otherName(s, me)}</p>
        </div>
      </div>
      <p>
        {dayTime(s.when)} · 30 min · {s.status}
      </p>
      {s.status === "pending" && me.id === s.mentor && (
        <div className="inline">
          <button
            className="primary"
            disabled={busy}
            onClick={() => update("accept")}
          >
            Accept
          </button>
          <button
            className="soft"
            disabled={busy}
            onClick={() => update("decline")}
          >
            Decline
          </button>
        </div>
      )}
      {s.status === "accepted" && (
        <>
          <button className="primary" onClick={() => go("messages", s.id)}>
            <MessageCircle size={18} />
            Open private chat
          </button>
          <a className="soft" href={calendar(s)} download="mentorship.ics">
            <CalendarPlus size={18} />
            Add to calendar
          </a>
          <p>Use the chat to agree on a meeting link or a place on campus.</p>
        </>
      )}
      {isOpen(s) &&
        s.when + 1800000 > now &&
        (s.status === "accepted" || s.student === me.id) && (
          <button
            className="link danger"
            disabled={busy}
            onClick={() => (confirm ? update("cancel") : set(true))}
          >
            {confirm ? "Confirm cancellation" : "Cancel session"}
          </button>
        )}
    </div>
  );
}
function Compose() {
  const {
    page,
    act,
    close,
    busy,
    state: { coach },
  } = useApp();
  const [title, body] = {
    questions: ["Your question", "Context and what you’ve tried"],
    interviews: [
      "Role and company",
      "Rounds, questions and tips (omit confidential material)",
    ],
    hackathons: [
      "Event or project name",
      "Challenge, dates, team needs and mentorship goals",
    ],
  }[page];
  async function submit(e) {
    e.preventDefault();
    if (await act({ action: "publish", kind: page, ...values(e) }, "Published"))
      close();
  }
  return (
    <form className="stack" onSubmit={submit}>
      <Field name="title" label={title} />
      <Field name="body" area rows={6} label={body} />
      {coach && (
        <label className="opt">
          <input type="checkbox" name="coachAllowed" />
          Allow excerpts from this post to be shared with OpenAI when others
          request coaching.
        </label>
      )}
      <button className="primary" disabled={busy}>
        Publish
      </button>
    </form>
  );
}
function Discussion({ p }) {
  const {
    state: { me, configured },
    act,
    busy,
    go,
  } = useApp();
  const command = (action) => act({ action, id: p.id });
  async function reply(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await act({ action: "reply", id: p.id, ...values(e) })) form.reset();
  }
  return (
    <div className="stack">
      <div className="inline">
        <Avatar person={p} />
        <div>
          <strong>{p.name}</strong>
          <p>{dayTime(p.created)}</p>
        </div>
        <Save id={p.id} />
      </div>
      <h2>{p.title}</h2>
      <p className="body">{p.body}</p>
      <div className="inline">
        <button
          className={p.votes.includes(me.id) ? "primary small" : "soft small"}
          onClick={() => command("vote")}
        >
          <ArrowUp size={15} />
          {total(p)} Upvote
        </button>
        {p.kind === "hackathons" && me.id !== p.author && (
          <button className="primary small" onClick={() => command("join")}>
            {p.members.some((m) => m.id === me.id) ? "Leave team" : "Join team"}
          </button>
        )}
        {configured !== false && (
          <button
            className="icon"
            aria-label="Report post"
            onClick={() => go("contact?report=" + encodeURIComponent(p.id))}
          >
            <Flag size={16} />
          </button>
        )}
      </div>
      {p.kind === "hackathons" && (
        <p>Team · {[p.name, ...p.members.map((m) => m.name)].join(", ")}</p>
      )}
      <strong>{p.replies.length} replies</strong>
      {p.replies.map((r, i) => (
        <div className="reply" key={i}>
          <strong>{r.name}</strong>
          <p className="body">{r.body}</p>
        </div>
      ))}
      <form className="inline" onSubmit={reply}>
        <input
          aria-label="Reply"
          name="body"
          placeholder="Write a reply..."
          required
          maxLength={2000}
        />
        <button className="primary" disabled={busy}>
          Reply
        </button>
      </form>
    </div>
  );
}
const drills = [
  [
    "Design a link shortener for your college.",
    "Clarify traffic, alias generation, collision handling, storage, redirects and expiry. Explain one trade-off.",
  ],
  [
    "How would you evaluate a mentor recommendation system?",
    "Describe relevance labels, recall at k, acceptance rates and monitoring for unequal exposure.",
  ],
  [
    "Tell me about a disagreement on a project.",
    "Explain the situation, your responsibility, how you listened, and a measurable outcome.",
  ],
  [
    "Find the longest substring without repeated characters.",
    "Use a sliding window and track the last position of each character. Test an empty input and repeated characters.",
  ],
];
function Practice() {
  const [i, set] = useState(0);
  const [shown, show] = useState(false);
  const { act } = useApp();
  return (
    <div className="stack">
      <strong>
        {i + 1} / {drills.length} · {drills[i][0]}
      </strong>
      <Field
        key={i}
        area
        label="Practice answer (private scratchpad)"
        rows={5}
      />
      {shown ? (
        <p className="body">{drills[i][1]}</p>
      ) : (
        <button className="soft" onClick={() => show(true)}>
          Show answer checklist
        </button>
      )}
      <div className="inline">
        <button
          className="link"
          onClick={() =>
            act({ action: "goal", title: drills[i][0] }, "Added to goals")
          }
        >
          Add to goals
        </button>
        <button
          className="primary"
          onClick={() => {
            set((i + 1) % drills.length);
            show(false);
          }}
        >
          {i === 3 ? "Restart" : "Next question"}
        </button>
      </div>
    </div>
  );
}
function Notices() {
  const { notices, act } = useApp();
  return notices.length ? (
    <>
      <button className="link" onClick={() => act({ action: "seen" })}>
        <Check size={16} /> Mark all seen
      </button>
      {notices.map((s) =>
        s.kind ? (
          <PostRow key={s.id} p={s} compact />
        ) : (
          <SessionRow key={s.id} s={s} />
        ),
      )}
    </>
  ) : (
    <Empty>You’re all caught up.</Empty>
  );
}
export default function Overlay() {
  const {
    modal: { type, id },
    state: { sessions, posts, mentors },
    error,
  } = useApp();
  const m = mentors.find((x) => x.id === id);
  const s = sessions.find((x) => x.id === id);
  const p = posts.find((x) => x.id === id);
  const [title, child] = {
    search: ["Search", <Find key="find" />],
    notifications: ["New activity", <Notices key="notes" />],
    match: ["AI mentor match", <Match key="match" />],
    mentor: ["Mentor profile", m && <Mentor key="mentor" m={m} />],
    request: ["Request a session", m && <Book key="book" m={m} />],
    session: ["Session details", s && <Session key="details" s={s} />],
    post: ["Discussion", p && <Discussion key="post" p={p} />],
    compose: ["New post", <Compose key="compose" />],
    practice: ["Interview practice", <Practice key="practice" />],
  }[type];
  return (
    <Modal title={title}>
      {child || <Empty>Item unavailable</Empty>}
      {error && <p role="alert">{error}</p>}
    </Modal>
  );
}
