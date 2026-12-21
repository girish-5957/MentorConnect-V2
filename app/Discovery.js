import { useEffect, useState, useRef } from "react";
import {
  Sparkles,
  SlidersHorizontal,
  RotateCcw,
  Bookmark,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { channels, services, degrees, filterFields } from "@/lib/profile.mjs";

import { useApp, Section, MentorGrid, Empty } from "./ui";
import { request } from "./Workspace";

export function useMentors(filters, delay = 0) {
  const [data, set] = useState(null);
  const key = JSON.stringify(filters);
  useEffect(() => {
    let current = true;
    let loading = false;
    async function refresh() {
      if (loading || !current) return;
      loading = true;
      try {
        const result = await request("matches", JSON.parse(key));
        if (current) set({ ...result, key });
      } catch (e) {
        if (current) set({ error: e.message, key });
      } finally {
        loading = false;
      }
    }
    const timer = setTimeout(refresh, delay);
    const interval = setInterval(() => {
      if (!document.hidden) refresh();
    }, 60000);
    window.addEventListener("focus", refresh);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
      current = false;
    };
  }, [key, delay]);
  return data?.key === key ? data : null;
}

function Results({ data, short = false }) {
  if (!data)
    return (
      <div role="status" className="empty">
        Finding available alumni…
      </div>
    );
  if (data.error) return <p role="alert">{data.error}</p>;
  if (!data.results.length)
    return (
      <Empty>
        {short
          ? "No verified alumni are accepting requests yet. New mentors will appear here when they join."
          : "No available mentors match these preferences. Try clearing a filter or check back later."}
      </Empty>
    );
  return <MentorGrid list={short ? data.results.slice(0, 3) : data.results} />;
}
export function Recommendations() {
  const data = useMentors({});
  return (
    <Section title="Top matches for you" to="mentors" label="Find mentors">
      <Results data={data} short />
    </Section>
  );
}
export function MentorStatus() {
  const {
    state: { me },
    act,
  } = useApp();
  const stats = me.stats || { count: 0, referrals: 0 };
  async function availability() {
    await act(
      { action: "availability", accepting: !me.accepting },
      "Availability updated",
    );
  }
  return (
    <Section title="Your mentorship">
      <div className="card mentorStatus">
        <div>
          <b>{me.accepting ? "Accepting new mentees" : "Requests paused"}</b>
          <p>
            {me.verified
              ? me.accepting
                ? "Visible in the mentor directory"
                : "Hidden from new searches"
              : "Hidden until your college approves your profile"}
          </p>
        </div>
        <div>
          <b>
            {stats.count ? stats.rating.toFixed(1) + " / 5" : "No reviews yet"}
          </b>
          <p>{stats.referrals} confirmed referrals</p>
        </div>
        <button className="soft" onClick={availability}>
          {me.accepting ? "Pause requests" : "Accept new mentees"}
        </button>
      </div>
    </Section>
  );
}

function Select({ label, name, options }) {
  return (
    <label>
      {label}
      <select name={name}>
        <option value="">Any</option>
        {options.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
}
const flags = {
  gap: "Teaches a skill I need",
  shared: "Shares my interests",
  referrals: "Confirmed referrals",
  active: "Active this week",
  prompt: "Response rate over 80%",
  inPerson: "Can meet in person",
};
function Advanced({ expanded }) {
  const [options, setOptions] = useState(null);
  useEffect(() => {
    if (!expanded || options) return;
    let active = true;
    request("matches")
      .then((data) => {
        if (active) setOptions(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [expanded, options]);
  return (
    <>
      {Object.entries(options || {}).map(([key, values]) => (
        <datalist key={key} id={"options-" + key}>
          {values.map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
      ))}
      <h3>Education and experience</h3>
      <div className="filterGrid">
        {Object.entries(filterFields).map(([key, label]) =>
          key === "degree" ? (
            <Select key={key} label={label} name={key} options={degrees} />
          ) : (
            <label key={key}>
              {label}
              <input
                name={key}
                list={"options-" + key}
                placeholder="Any"
                maxLength={100}
              />
            </label>
          ),
        )}
        <label>
          Graduation year
          <input
            name="year"
            type="number"
            placeholder="YYYY"
            min="1950"
            max="2100"
          />
        </label>
        <label>
          Min. years of experience
          <input type="number" name="minYears" min="0" max="65" />
        </label>
        <label>
          Max. years of experience
          <input type="number" name="maxYears" min="0" max="65" />
        </label>
        <label>
          Skills (all required)
          <input
            name="skills"
            list="options-skills"
            maxLength={100}
            placeholder="AWS, Python"
          />
        </label>
        <label>
          Project contains
          <input name="project" maxLength={100} placeholder="GenAI" />
        </label>
        <label>
          Club or interest
          <input
            name="interest"
            list="options-interests"
            maxLength={100}
            placeholder="Coding club"
          />
        </label>
        <label>
          Name or keyword
          <input name="keyword" maxLength={100} placeholder="Search profiles" />
        </label>
      </div>
      <h3>Mentorship preferences</h3>
      <div className="filterGrid">
        <Select label="Service" name="service" options={services} />
        <Select label="Meeting mode" name="mode" options={channels} />
        <Select label="Rated 4+ for" name="endorsed" options={services} />
        <Select
          label="Minimum rating"
          name="minRating"
          options={[3, 4, 4.5, 5]}
        />
      </div>
      <div className="filterGrid flags">
        {Object.entries(flags).map(([key, label]) => (
          <label className="opt" key={key}>
            <input type="checkbox" name={key} />
            {label}
          </label>
        ))}
      </div>
      <p>
        Filters require exact values unless marked otherwise. Skill gaps come
        from skills you want to learn. Referrals require student confirmation.
      </p>
    </>
  );
}

export function Directory() {
  const {
    state: { me },
    act,
    busy,
  } = useApp();
  const form = useRef(null);
  const [naming, setNaming] = useState(false);
  const [expanded, show] = useState(false);
  const [filters, set] = useState({});
  const data = useMentors(filters);
  const count = Object.keys(filters).filter(
    (k) => !["query", "sort", "page"].includes(k),
  ).length;
  const page = filters.page || 1;
  function restore(search) {
    for (const el of form.current.elements) {
      if (!el.name) continue;
      if (el.type === "checkbox") el.checked = !!search.filters[el.name];
      else el.value = search.filters[el.name] ?? "";
    }
    show(false);
    setNaming(false);
    set(search.filters);
  }
  async function save(e) {
    e.preventDefault();
    const name = new FormData(e.currentTarget).get("searchName");
    if (await act({ action: "saveSearch", name, filters }, "Search saved"))
      setNaming(false);
  }
  function submit(e) {
    e.preventDefault();
    const entries = [...new FormData(e.currentTarget)]
      .filter(([, v]) => v.trim())
      .map(([k, v]) => [k, Object.hasOwn(flags, k) ? true : v.trim()]);
    setNaming(false);
    set({ ...Object.fromEntries(entries), sort: filters.sort || "match" });
    show(false);
  }
  if (me.role === "mentor" && !me.verified)
    return <Empty>Your college needs to verify your profile first.</Empty>;
  return (
    <>
      <form
        className="card discover"
        ref={form}
        onSubmit={submit}
        onReset={() => {
          setNaming(false);
          set({});
          show(false);
        }}
      >
        <h2>
          <Sparkles size={22} /> Find your mentor
        </h2>
        <p>
          We rank verified alumni who are accepting requests using your profile
          and what you need today.
        </p>
        <div className="findTools">
          <input
            type="search"
            aria-label="Describe your goal"
            name="query"
            maxLength={400}
            placeholder="I need help moving into product management…"
          />
          <button
            type="button"
            aria-expanded={expanded}
            className="soft"
            onClick={() => show(!expanded)}
          >
            <SlidersHorizontal size={16} /> Filters {count || ""}
          </button>
          {!expanded && <button className="primary">Find matches</button>}
        </div>
        <div hidden={!expanded}>
          <Advanced expanded={expanded} />
          <div className="stepNav">
            <button type="reset" className="link">
              Clear filters
            </button>
            <button className="primary">Apply filters</button>
          </div>
        </div>
        {!expanded && (count > 0 || filters.query) && (
          <div className="inline reset">
            <button
              type="button"
              className="link"
              onClick={() => setNaming(!naming)}
            >
              <Bookmark size={15} /> Save search
            </button>
            <button className="link" type="reset">
              <RotateCcw size={15} />
              Clear search and filters
            </button>
          </div>
        )}
      </form>
      {naming && (
        <form className="inline searchName" onSubmit={save}>
          <input
            name="searchName"
            aria-label="Search name"
            placeholder="Name this search"
            maxLength={60}
            required
          />
          <button className="primary" disabled={busy}>
            Save
          </button>
          <button
            type="button"
            className="link"
            onClick={() => setNaming(false)}
          >
            Cancel
          </button>
        </form>
      )}
      {me.searches.length > 0 && (
        <div className="shortcuts">
          <b>Saved searches</b>
          {me.searches.map((s) => (
            <span key={s.id}>
              <button type="button" onClick={() => restore(s)}>
                {s.name}
              </button>
              <button
                type="button"
                aria-label={"Remove search " + s.name}
                onClick={() =>
                  act({ action: "removeSearch", id: s.id }, "Search removed")
                }
              >
                <X size={15} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="sectionTitle">
        <h2>
          {data?.total != null
            ? data.total +
              " available " +
              (data.total === 1 ? "mentor" : "mentors")
            : "Mentors"}
        </h2>
        <select
          aria-label="Sort by"
          value={filters.sort || "match"}
          onChange={(e) => set({ ...filters, sort: e.target.value, page: 1 })}
        >
          <option value="match">Best match</option>
          <option value="rating">Highest rated</option>
          <option value="experience">Most experienced</option>
          <option value="referrals">Most referrals</option>
        </select>
      </div>
      <Results data={data} />
      {data?.total > 12 && (
        <div className="pageButtons">
          <button
            disabled={page === 1}
            className="soft"
            onClick={() => set({ ...filters, page: page - 1 })}
          >
            <ChevronLeft size={16} />
            Previous
          </button>
          {page} of {Math.ceil(data.total / 12)}
          <button
            disabled={page * 12 >= data.total}
            className="soft"
            onClick={() => set({ ...filters, page: page + 1 })}
          >
            Next
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </>
  );
}
