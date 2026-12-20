import { createContext, useContext, useEffect, useRef } from "react";
import {
  X,
  ArrowRight,
  Bookmark,
  BadgeCheck,
  Star,
  CalendarDays,
  MessageCircle,
  ChevronUp,
  ArrowUpRight,
} from "lucide-react";
import { otherName } from "@/lib/actions.mjs";
export const Context = createContext(null);
export const useApp = () => useContext(Context);
export const dayTime = (when) =>
  new Date(when).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
export const time = (when) =>
  new Date(when).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
export const total = (p) => (p.base || 0) + p.votes.length;
export const newest = (items) =>
  [...items].sort((a, b) => b.updated - a.updated);
export const topicNames = {
  questions: "Community Q&A",
  interviews: "Interview hub",
  hackathons: "Hackathons",
};
export function Avatar({ person, size = 42 }) {
  const pic = person.pic;
  return (
    <span
      aria-hidden="true"
      className={"avatar " + (pic != null ? "photo" : "")}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.35,
        backgroundPosition:
          pic != null
            ? (pic % 3) * 50 + "% " + Math.floor(pic / 3) * 50 + "%"
            : undefined,
      }}
    >
      {pic == null &&
        person.name
          ?.split(" ")
          .slice(0, 2)
          .map((s) => s[0])
          .join("")}
    </span>
  );
}
export function Verified() {
  return (
    <BadgeCheck
      className="verified"
      size={18}
      fill="#3786f6"
      stroke="white"
      aria-label="Verified alumnus"
    />
  );
}
export function Brand() {
  return (
    <span className="brand">
      <svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" rx="12" fill="currentColor" />
        <path
          fill="none"
          stroke="#fff"
          strokeWidth="4.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M8 28V12l12 12 12-12v16"
        />
        <circle cx="20" cy="11" r="3.5" fill="#fff" />
      </svg>
      MentorConnect
    </span>
  );
}
export function Company({ name }) {
  return (
    <span className="company">
      {name === "Google" ? (
        <svg viewBox="0 0 24 24" width="16" height="16">
          <path
            fill="#4285F4"
            d="M23.5 12.3c0-.9-.1-1.7-.2-2.4H12v4.5h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.8c2.3-2.1 3.6-5.1 3.6-8.7"
          />
          <path
            fill="#34A853"
            d="M12 24c3.2 0 5.9-1.1 7.9-3l-3.8-3A7.2 7.2 0 0 1 5.3 14.3h-4v3A12 12 0 0 0 12 24"
          />
          <path
            fill="#FBBC05"
            d="M5.3 14.3a7 7 0 0 1 0-4.6v-3h-4a12 12 0 0 0 0 10.6z"
          />
          <path
            fill="#EA4335"
            d="M12 4.7c1.8 0 3.4.6 4.6 1.8L20 3.2A12 12 0 0 0 1.3 6.7l4 3a7.2 7.2 0 0 1 6.7-5"
          />
        </svg>
      ) : name === "Microsoft" ? (
        <i className="ms" />
      ) : name === "Figma" ? (
        <svg width="13" height="17" viewBox="0 0 20 30">
          <path d="M10 0H5a5 5 0 0 0 0 10h5" fill="#f24e1e" />
          <path d="M10 0h5a5 5 0 0 1 0 10h-5" fill="#ff7262" />
          <circle fill="#1abcfe" cx="15" cy="15" r="5" />
          <path d="M10 10H5a5 5 0 0 0 0 10h5" fill="#a259ff" />
          <path d="M10 20H5a5 5 0 1 0 5 5" fill="#0acf83" />
        </svg>
      ) : null}
      {name}
    </span>
  );
}
export function Tags({ values }) {
  return (
    <div className="tags">
      {values.map((x) => (
        <span key={x}>{x}</span>
      ))}
    </div>
  );
}
export function Empty({ children }) {
  return <div className="empty">{children}</div>;
}
export function Section({ title, to, label = "View all", children }) {
  const { go } = useApp();
  return (
    <section>
      <div className="sectionTitle">
        <h2>{title}</h2>
        {to && (
          <button className="link" onClick={() => go(to)}>
            {label}
            <ArrowRight size={16} />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}
export function Save({ id }) {
  const {
    state: { me },
    act,
  } = useApp();
  const saved = me.saved.includes(id);
  return (
    <button
      className={"icon save " + (saved ? "purple" : "")}
      aria-pressed={saved}
      aria-label={saved ? "Remove bookmark" : "Save bookmark"}
      onClick={() =>
        act(
          { action: "save", id },
          saved ? "Removed from saved" : "Added to saved",
        )
      }
    >
      <Bookmark size={20} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
export function MentorCard({ m }) {
  const { open } = useApp();
  function view() {
    open("mentor", m.id);
  }
  return (
    <article className="card mentor">
      <Save id={m.id} />
      <button className="person" onClick={view}>
        <Avatar person={m} size={66} />
        <span className="identity">
          <b>
            {m.name} <Verified />
          </b>
          <span>{m.title}</span>
          <Company name={m.company} />
        </span>
      </button>
      <Tags values={m.skills.slice(0, 3)} />
      <div className="cardfoot">
        <span className="rating">
          {m.count ? (
            <>
              <Star size={16} fill="#ffb328" color="#ffb328" />
              <strong>{m.rating.toFixed(1)}</strong> ({m.count} reviews)
            </>
          ) : (
            m.years + " yrs experience"
          )}
        </span>
        <button className="soft small" onClick={view}>
          View profile
          <ArrowUpRight size={15} />
        </button>
      </div>
    </article>
  );
}
export function MentorGrid({ list }) {
  return list.length ? (
    <div className="mentorGrid">
      {list.map((m) => (
        <MentorCard m={m} key={m.id} />
      ))}
    </div>
  ) : (
    <Empty>No matching verified mentors yet.</Empty>
  );
}
export function DateBox({ when }) {
  const date = new Date(when);
  return (
    <span className="dateBox">
      <small>{date.toLocaleDateString("en-US", { month: "short" })}</small>
      {date.getDate()}
    </span>
  );
}
export function SessionRow({ s, compact = false }) {
  const {
    state: { me },
    open,
  } = useApp();
  return (
    <button className="row session" onClick={() => open("session", s.id)}>
      <DateBox when={s.when} />
      <span className="grow">
        <b>{s.title}</b>
        <span>with {otherName(s, me)}</span>
        {!compact && (
          <span>
            <CalendarDays size={14} /> {dayTime(s.when)} · 30 min
          </span>
        )}
      </span>
      {compact ? (
        <span className="hour">{time(s.when)}</span>
      ) : (
        <span className={"status " + s.status}>{s.status}</span>
      )}
    </button>
  );
}
export function PostRow({ p, compact = false }) {
  const { open } = useApp();
  return (
    <div className="row post">
      <button className="rowButton" onClick={() => open("post", p.id)}>
        <span className="vote">
          <ChevronUp size={17} />
          {total(p)}
        </span>
        <span className="grow">
          <b>{p.title}</b>
          <span>
            {p.name} <i /> <MessageCircle size={14} />
            {p.replies.length} {p.replies.length === 1 ? "reply" : "replies"}{" "}
            {p.kind === "hackathons" && " · " + p.members.length + " joined"}
          </span>
        </span>
      </button>
      {!compact && <Save id={p.id} />}
    </div>
  );
}
export function Modal({ title, children }) {
  const { close } = useApp();
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label={title}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="dialogInner">
        <div className="sectionTitle">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export const values = (e) => Object.fromEntries(new FormData(e.currentTarget));
export function Field({ label, area = false, ...props }) {
  const Tag = area ? "textarea" : "input";
  return (
    <label>
      {label}
      <Tag required maxLength={area ? 2000 : 100} {...props} />
    </label>
  );
}
