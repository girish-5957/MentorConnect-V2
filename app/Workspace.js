"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  ShieldCheck,
  LayoutDashboard,
  UsersRound,
  CalendarDays,
  MessagesSquare,
  Bookmark,
  MessageCircleQuestionMark,
  BriefcaseBusiness,
  Trophy,
  Target,
  Settings,
  LifeBuoy,
  Menu,
  Bell,
  Search,
  ChevronDown,
  LogIn,
  LogOut,
  UserRound,
  Sparkles,
  ArrowRight,
  Command,
  X,
} from "lucide-react";
import { applyLocal, change, Invalid, unread } from "@/lib/actions.mjs";
import { sample } from "@/lib/sample.mjs";
import { Avatar, Brand, Context } from "./ui";
import {
  Dashboard,
  Directory,
  Community,
  Sessions,
  Messages,
  Goals,
  Saved,
} from "./Pages";
import { Account, Contact, SettingsPage } from "./Account";
import Coordinator from "./Coordinator";
import Overlay from "./Overlay";

const main = [
  ["", "Dashboard", LayoutDashboard],
  ["mentors", "Find mentors", UsersRound],
  ["sessions", "My sessions", CalendarDays],
  ["messages", "Messages", MessagesSquare],
  ["saved", "Saved", Bookmark],
  ["goals", "My goals", Target],
];
const community = [
  ["questions", "Community Q&A", MessageCircleQuestionMark],
  ["interviews", "Interview hub", BriefcaseBusiness],
  ["hackathons", "Hackathons", Trophy],
];
const help = [
  ["contact", "Help & contact", LifeBuoy],
  ["profile", "Settings", Settings],
];
const pages = {
  coordinator: Coordinator,
  "": Dashboard,
  mentors: Directory,
  sessions: Sessions,
  messages: Messages,
  saved: Saved,
  goals: Goals,
  questions: Community,
  interviews: Community,
  hackathons: Community,
  profile: SettingsPage,
  contact: Contact,
};
const accounts = ["login", "registration", "forgotPassword", "resetPassword"];
const aliases = {
  network: "mentors",
  alumniFilter: "mentors",
  aluminiFilter: "mentors",
  placement: "interviews",
};
const key = "mentorconnect.demo.v1";
export async function request(url, data) {
  const res = await fetch(
    "/api/" + url,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : { cache: "no-store" },
  );
  if (!res.headers.get("content-type")?.includes("json"))
    throw Error("The service is unavailable. Please try again.");
  const body = await res.json();
  if (!res.ok) throw Error(body.error || "Please try again.");
  return body;
}
function demo() {
  try {
    return JSON.parse(localStorage.getItem(key)) || sample();
  } catch {
    return sample();
  }
}
export default function Workspace() {
  const path = usePathname().replace(/^\//, "");
  const page = Object.hasOwn(aliases, path) ? aliases[path] : path;
  const [state, setState] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(tick);
  }, []);
  const [modal, setModal] = useState(null);
  const [panel, setPanel] = useState("");
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [thread, setThread] = useState(null);
  const [drawer, setDrawer] = useState(false);
  const timer = useRef();
  const version = useRef(0);
  const notify = useCallback((msg) => {
    setToast(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 3500);
  }, []);
  const refresh = useCallback(async () => {
    const seq = ++version.current;
    const data = await request("workspace");
    if (seq !== version.current) return;
    setState(data.demo ? { ...demo(), ...data } : data);
  }, []);
  useEffect(() => {
    let active = true;
    const load = () =>
      refresh().catch((e) => {
        if (active) setError(e.message);
      });
    load();
    window.addEventListener("focus", load);
    return () => {
      active = false;
      window.removeEventListener("focus", load);
    };
  }, [refresh]);
  useEffect(() => {
    if (state?.demo !== false) return;
    const timer = setInterval(
      () => {
        if (!document.hidden)
          refresh().catch(() =>
            notify("Unable to sync. Check your connection."),
          );
      },
      page === "messages" ? 5000 : 30000,
    );
    return () => clearInterval(timer);
  }, [refresh, state?.demo, page, notify]);
  function close() {
    setModal(null);
    setPanel("");
    setDrawer(false);
    setError("");
  }
  function open(type, id) {
    close();
    setModal({ type, id });
  }
  function go(dest, conversation) {
    close();
    if (conversation) setThread(conversation);
    window.history.pushState(null, "", "/" + dest);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    const keys = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPanel("");
        setModal({ type: "search" });
      }
      if (e.key === "Escape") {
        setPanel("");
        setDrawer(false);
      }
    };
    function pop() {
      setPanel("");
      setDrawer(false);
      setModal(null);
      setError("");
    }
    window.addEventListener("keydown", keys);
    window.addEventListener("popstate", pop);
    return () => {
      window.removeEventListener("keydown", keys);
      window.removeEventListener("popstate", pop);
    };
  }, []);
  async function act(input, success) {
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      if (state.demo) {
        const updated = applyLocal(
          state,
          change(state, input, crypto.randomUUID()),
        );
        localStorage.setItem(key, JSON.stringify(updated));
        setState(updated);
      } else {
        await request("workspace", input);
        await refresh();
      }
      if (success) notify(success);
      return true;
    } catch (e) {
      const msg =
        e instanceof Invalid || !state.demo
          ? e.message
          : "Check your entries and choose a future time within 180 days.";
      if (modal) setError(msg);
      else notify(msg);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function account(input, dest) {
    setBusy(true);
    setError("");
    try {
      await request("account", input);
      if (input.action === "code") {
        notify("Check your college email for the 8-digit code.");
        return true;
      }
      if (input.action === "forgot") {
        notify("If your account exists, check your email for a reset link.");
        return true;
      }
      if (input.action === "contact") {
        notify("Message received by the campus team.");
        return true;
      }
      await refresh();
      go(dest || "");
      if (input.action === "reset")
        notify("Password changed. Sign in to continue.");
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  if (!state)
    return (
      <main className="loading">
        <Brand />
        {error ? (
          <>
            <p>{error}</p>
            <button className="primary" onClick={() => location.reload()}>
              Retry
            </button>
          </>
        ) : (
          <i />
        )}
      </main>
    );
  const { me, sessions, posts } = state;
  const count = sessions.reduce((n, s) => n + unread(s, me), 0);
  const notices = [
    ...sessions.filter((s) => s.updated > me.seen),
    ...posts.filter((p) => p.updated > me.seen && p.author === me.id),
  ].sort((a, b) => b.updated - a.updated);
  const nav = (items) =>
    items.map(([dest, label, Icon]) => (
      <button
        key={dest}
        aria-label={label}
        className={"navItem " + (page === dest ? "active" : "")}
        aria-current={page === dest ? "page" : undefined}
        onClick={() => go(dest)}
      >
        <Icon size={20} />
        {label}
        {dest === "messages" && count > 0 && (
          <span className="counter">{count}</span>
        )}
      </button>
    ));
  const Page = Object.hasOwn(pages, page) ? pages[page] : Dashboard;
  const staff = state.admin
    ? [["coordinator", "Coordinator", ShieldCheck]]
    : [];
  const heading =
    [...staff, ...main, ...community, ...help].find(
      (x) => x[0] === page,
    )?.[1] || "Dashboard";
  return (
    <Context.Provider
      value={{
        state,
        refresh,
        now,
        go,
        open,
        close,
        page,
        busy,
        error,
        setError,
        act,
        account,
        notify,
        thread,
        setThread,
        modal,
        notices,
      }}
    >
      {accounts.includes(page) ? (
        <Account key={page} />
      ) : (
        <>
          {drawer && (
            <button
              className="scrim"
              aria-label="Close navigation"
              onClick={close}
            />
          )}
          <aside className={drawer ? "drawer" : ""}>
            <div className="logoArea">
              <button onClick={() => go("")}>
                <Brand />
              </button>
              <button
                aria-label="Close navigation"
                className="icon mobile"
                onClick={close}
              >
                <X />
              </button>
            </div>
            <nav>
              <small>Workspace</small>
              {nav(main)}
              <small>Community</small>
              {nav(community)}
            </nav>
            <div className="asideBottom">
              {state.demo && (
                <div className="demoCard">
                  <strong>Demo workspace</strong>
                  {state.configured ? (
                    <button onClick={() => go("login")}>
                      Sign in or register <ArrowRight size={15} />
                    </button>
                  ) : (
                    <p>Fictional profiles · saved in this browser</p>
                  )}
                </div>
              )}
              {nav(staff)}
              {nav(help)}
            </div>
          </aside>
          <div className="surface">
            <header>
              <button
                className="icon mobile"
                aria-label="Open navigation"
                onClick={() => setDrawer(true)}
              >
                <Menu />
              </button>
              <h1>{heading}</h1>
              <button
                className="searchTrigger"
                onClick={() => open("search")}
                aria-label="Search"
              >
                <Search size={18} />
                <span>Search mentors, topics...</span>
                <kbd>
                  <Command size={12} />K
                </kbd>
              </button>
              <button
                className="icon bell"
                onClick={() => open("notifications")}
                aria-label="Notifications"
              >
                <Bell size={21} />
                {notices.length > 0 && <i />}
              </button>
              <button
                className="profileTrigger"
                aria-label="Account menu"
                aria-expanded={!!panel}
                onClick={() => setPanel(panel ? "" : "account")}
              >
                <Avatar person={me} size={39} />
                <span>
                  <b>{me.name}</b>
                  <small>
                    {state.demo
                      ? "Demo student"
                      : me.role === "mentor"
                        ? "Alumni mentor"
                        : "Student"}
                  </small>
                </span>
                <ChevronDown size={16} />
              </button>
              {panel && (
                <>
                  <button
                    className="outside"
                    aria-label="Close menu"
                    onClick={close}
                  />
                  <div className="dropdown card">
                    <button onClick={() => go("profile")}>
                      <UserRound /> Edit profile
                    </button>
                    <button onClick={() => open("match")}>
                      <Sparkles /> AI mentor match
                    </button>
                    {state.demo ? (
                      state.configured && (
                        <>
                          <button onClick={() => go("login")}>
                            <LogIn /> Sign in
                          </button>
                          <button onClick={() => go("registration")}>
                            <UsersRound /> Create account
                          </button>
                        </>
                      )
                    ) : (
                      <button
                        onClick={() => account({ action: "logout" }, "login")}
                      >
                        <LogOut /> Sign out
                      </button>
                    )}
                  </div>
                </>
              )}
            </header>
            <main className="content">
              {!me.verified && me.role === "mentor" && (
                <div className="notice">
                  Your alumni registration is awaiting college verification.{" "}
                  <button className="link" onClick={() => go("contact")}>
                    Contact coordinator
                  </button>
                </div>
              )}
              <Page key={page} />
            </main>
          </div>
          {modal && <Overlay key={modal.type + modal.id} />}
        </>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </Context.Provider>
  );
}
