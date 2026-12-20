import { useState, useRef, useEffect } from "react";
import {
  Sparkles,
  ArrowRight,
  Search,
  Plus,
  Send,
  Trash2,
  Check,
  CalendarDays,
  Flame,
  ArrowLeft,
} from "lucide-react";
import { otherName, unread, isOpen } from "@/lib/actions.mjs";
import {
  useApp,
  Avatar,
  MentorGrid,
  Section,
  SessionRow,
  PostRow,
  Empty,
  total,
  topicNames,
  values,
  dayTime,
  newest,
} from "./ui";

export const includes = (text, q) =>
  text.toLowerCase().includes(q.toLowerCase().trim());
export const filterMentor = (m, q) =>
  includes([m.name, m.company, m.title, ...m.skills, m.bio].join(" "), q);
export function Dashboard() {
  const {
    now,
    state: { me, mentors, sessions, posts },
    open,
    go,
  } = useApp();
  const score = (m) =>
    m.skills.filter((s) =>
      me.skills.some((i) => i.toLowerCase() === s.toLowerCase()),
    ).length;
  const list = mentors
    .filter((m) => me.id !== m.id)
    .sort((a, b) => score(b) - score(a))
    .slice(0, 3);
  const upcoming = sessions
    .filter((s) => s.when + 1800000 > now && s.status === "accepted")
    .sort((a, b) => a.when - b.when);
  const pending = sessions.filter(
    (s) => s.status === "pending" && me.role === "mentor",
  );
  const top = posts
    .filter((p) => p.kind === "questions")
    .sort((a, b) => total(b) - total(a))
    .slice(0, 3);
  return (
    <>
      <div className="hero">
        <div>
          <h2>
            Welcome back, {me.name.split(" ")[0]}! <span>👋</span>
          </h2>
          <p>
            {me.role === "student"
              ? "Ready to take the next step in your career?"
              : "Share your experience with the next generation."}
          </p>
          {me.role === "student" ? (
            <button className="primary" onClick={() => open("match")}>
              <Sparkles size={18} />
              AI mentor match
            </button>
          ) : (
            <button className="primary" onClick={() => go("sessions")}>
              Review requests
              <ArrowRight size={17} />
            </button>
          )}
        </div>
      </div>
      {pending.length > 0 && (
        <button className="notice" onClick={() => go("sessions")}>
          {pending.length} session request(s) awaiting your response{" "}
          <ArrowRight size={17} />
        </button>
      )}
      <Section title="Recommended mentors" to="mentors">
        <MentorGrid list={list} />
      </Section>
      <div className="split">
        <Section
          title={
            <>
              <CalendarDays />
              Upcoming sessions
            </>
          }
          to="sessions"
        >
          <div className="card rows">
            {upcoming.slice(0, 3).map((s) => (
              <SessionRow s={s} key={s.id} compact />
            ))}
            {!upcoming.length && (
              <Empty>
                No confirmed sessions yet.{" "}
                <button
                  className="link"
                  onClick={() =>
                    go(me.role === "mentor" ? "sessions" : "mentors")
                  }
                >
                  {me.role === "mentor" ? "Review requests" : "Find a mentor"}
                </button>
              </Empty>
            )}
          </div>
        </Section>
        <Section
          title={
            <>
              <Flame className="hot" />
              Trending questions
            </>
          }
          to="questions"
        >
          <div className="card rows">
            {top.map((p) => (
              <PostRow p={p} key={p.id} compact />
            ))}
            {!top.length && (
              <Empty>Start the first discussion in Community Q&A.</Empty>
            )}
          </div>
        </Section>
      </div>
    </>
  );
}
function Filter({ value, set, placeholder }) {
  return (
    <div className="filter">
      <Search size={19} />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  );
}
function Tabs({ options, selected, set }) {
  return (
    <div className="tabs">
      {options.map((item) => (
        <button
          key={item}
          aria-pressed={item === selected}
          onClick={() => set(item)}
        >
          {item}
        </button>
      ))}
    </div>
  );
}
export function Directory() {
  const {
    state: { mentors },
    open,
  } = useApp();
  const [q, set] = useState("");
  const [skill, pick] = useState("");
  return (
    <>
      <div className="toolbar">
        <Filter
          value={q}
          set={set}
          placeholder="Search by name, expertise or company"
        />
        <select
          aria-label="Filter expertise"
          value={skill}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">All skills</option>
          {[...new Set(mentors.flatMap((m) => m.skills))].sort().map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button className="primary" onClick={() => open("match")}>
          <Sparkles size={18} />
          AI mentor match
        </button>
      </div>
      <MentorGrid
        list={mentors.filter(
          (m) => filterMentor(m, q) && (!skill || m.skills.includes(skill)),
        )}
      />
    </>
  );
}
export function Sessions() {
  const {
    now,
    state: { sessions, me },
    go,
  } = useApp();
  const [tab, set] = useState("All");
  const list = sessions
    .filter(
      (s) =>
        tab === "All" ||
        (tab === "Past"
          ? s.when + 1800000 < now
          : tab === "Upcoming"
            ? s.status === "accepted" && s.when + 1800000 >= now
            : s.status === "pending"),
    )
    .sort((a, b) => a.when - b.when);
  return (
    <>
      <div className="toolbar">
        <Tabs
          options={["All", "Upcoming", "Pending", "Past"]}
          selected={tab}
          set={set}
        />
        {me.role === "student" && (
          <button className="primary" onClick={() => go("mentors")}>
            <Plus size={18} />
            Request a session
          </button>
        )}
      </div>
      <div className="card rows">
        {list.map((s) => (
          <SessionRow s={s} key={s.id} />
        ))}
        {!list.length && <Empty>No sessions in this view.</Empty>}
      </div>
    </>
  );
}
export function Saved() {
  const {
    state: { mentors, posts, me },
  } = useApp();
  const saved = (items) => items.filter((x) => me.saved.includes(x.id));
  return (
    <>
      <Section title="Mentors" to="mentors">
        {saved(mentors).length ? (
          <MentorGrid list={saved(mentors)} />
        ) : (
          <Empty>Bookmark mentors to find them here.</Empty>
        )}
      </Section>
      <Section title="Community posts">
        <div className="card rows">
          {saved(posts).map((p) => (
            <PostRow key={p.id} p={p} />
          ))}
          {!saved(posts).length && (
            <Empty>
              Save a question, interview or hackathon to revisit it here.
            </Empty>
          )}
        </div>
      </Section>
    </>
  );
}
export function Community() {
  const {
    state: { posts, me },
    open,
    page,
  } = useApp();
  const [q, set] = useState("");
  const [tab, pick] = useState("Latest");
  const list = posts.filter(
    (p) =>
      p.kind === page &&
      includes([p.title, p.body, p.name].join(" "), q) &&
      (tab !== "Mine" || p.author === me.id) &&
      (tab !== "Joined" || p.members.some((m) => m.id === me.id)) &&
      (tab !== "Unanswered" || !p.replies.length),
  );
  if (tab === "Popular") list.sort((a, b) => total(b) - total(a));
  const labels = {
    questions: "Ask a question",
    interviews: "Share experience",
    hackathons: "Start a team",
  };
  return (
    <>
      <div className="toolbar">
        <Filter
          value={q}
          set={set}
          placeholder={"Search " + topicNames[page].toLowerCase()}
        />
        {page !== "interviews" || me.verified ? (
          <button className="primary" onClick={() => open("compose")}>
            <Plus size={17} />
            {labels[page]}
          </button>
        ) : (
          <button className="soft" onClick={() => open("practice")}>
            Practice interview <ArrowRight size={16} />
          </button>
        )}
      </div>
      <Tabs
        options={[
          "Latest",
          "Popular",
          "Mine",
          ...(page === "hackathons"
            ? ["Joined"]
            : page === "questions"
              ? ["Unanswered"]
              : []),
        ]}
        selected={tab}
        set={pick}
      />
      <div className="card rows">
        {list.map((p) => (
          <PostRow p={p} key={p.id} />
        ))}
        {!list.length && (
          <Empty>
            No posts found.{" "}
            {page === "interviews"
              ? "Verified alumni can share their interview experiences here."
              : ""}
          </Empty>
        )}
      </div>
    </>
  );
}
export function Goals() {
  const {
    state: {
      me: { goals },
    },
    act,
    busy,
    open,
  } = useApp();
  const n = goals.filter((g) => g.done).length;
  async function add(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await act({ action: "goal", ...values(e) })) form.reset();
  }
  return (
    <section className="card block">
      <h2>Your learning plan</h2>
      <p>
        {n} of {goals.length} goals completed
      </p>
      <progress value={n} max={goals.length || 1} />
      <form className="inline" onSubmit={add}>
        <input
          name="title"
          required
          maxLength={100}
          placeholder="Add a goal, e.g. practice a system design interview"
          aria-label="Goal"
        />
        <button className="primary" disabled={busy}>
          <Plus size={18} /> Add
        </button>
      </form>
      {goals.map((g) => (
        <div className="row goal" key={g.id}>
          <button
            className={"check " + (g.done ? "done" : "")}
            onClick={() => act({ action: "complete", id: g.id })}
            aria-pressed={g.done}
          >
            <span>{g.done && <Check size={14} />}</span>
            {g.title}
          </button>
          <button
            className="icon"
            onClick={() => open("match", g.title)}
            aria-label="Find mentor for goal"
          >
            <Sparkles size={18} />
          </button>
          <button
            className="icon"
            aria-label="Delete goal"
            onClick={() => act({ action: "remove", id: g.id })}
          >
            <Trash2 size={17} />
          </button>
        </div>
      ))}
    </section>
  );
}
export function Messages() {
  const {
    state: { me, sessions, mentors },
    thread,
    setThread,
    act,
    busy,
    open,
  } = useApp();
  const chats = newest(
    sessions.filter((s) => s.status === "accepted" || s.messages.length),
  );
  const active = chats.find((s) => s.id === thread) || chats[0];
  const ref = useRef();
  const bottom = useRef();
  const lastRead = useRef();
  const id = active?.id;
  const n = active?.messages.length;
  const pending = active && unread(active, me);
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [id, n]);
  useEffect(() => {
    if (
      pending &&
      !busy &&
      (thread === id || (!thread && window.innerWidth > 910)) &&
      lastRead.current !== id + ":" + n
    ) {
      lastRead.current = id + ":" + n;
      act({ action: "read", id });
    }
  }, [thread, id, pending, busy, act, n]);
  async function send(e) {
    e.preventDefault();
    if (await act({ action: "message", id, ...values(e) })) ref.current.reset();
  }
  const person = (s) =>
    mentors.find((m) => m.id === s.mentor && m.id !== me.id) || {
      name: otherName(s, me),
    };
  if (!active)
    return <Empty>Private chats open when an alumnus accepts a session.</Empty>;
  return (
    <div className={"card chat " + (thread ? "selected" : "")}>
      <div className="chatList">
        {chats.map((s) => (
          <button
            className={"row " + (s === active ? "highlight" : "")}
            key={s.id}
            onClick={() => setThread(s.id)}
          >
            <Avatar person={person(s)} />
            <span className="grow">
              <b>{otherName(s, me)}</b>
              <span>{s.title}</span>
            </span>
            {unread(s, me) > 0 && (
              <span className="counter">{unread(s, me)}</span>
            )}
          </button>
        ))}
      </div>
      <div className="chatView">
        <div className="row">
          <button
            className="icon mobile"
            onClick={() => setThread(null)}
            aria-label="Back to chats"
          >
            <ArrowLeft />
          </button>
          <Avatar person={person(active)} />
          <strong>{otherName(active, me)}</strong>
          <button className="link" onClick={() => open("session", id)}>
            Session details
          </button>
        </div>
        <div className="bubbles">
          {active.messages.map((m, i) => (
            <div key={i} className={m.from === me.id ? "sent" : ""}>
              <p>{m.body}</p>
              <small>{dayTime(m.at)}</small>
            </div>
          ))}
          <div ref={bottom} />
        </div>
        {isOpen(active) ? (
          <form key={id} className="inline" onSubmit={send} ref={ref}>
            <input
              name="body"
              placeholder="Write a message..."
              maxLength={2000}
              aria-label="Message"
              required
            />
            <button className="primary" disabled={busy} aria-label="Send">
              <Send size={18} />
            </button>
          </form>
        ) : (
          <p>This session is closed.</p>
        )}
      </div>
    </div>
  );
}
