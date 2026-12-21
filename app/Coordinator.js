import { useEffect, useState } from "react";
import { useApp, Empty } from "./ui";
import { request } from "./Workspace";

export default function Coordinator() {
  const {
    state: { admin },
    refresh,
    notify,
  } = useApp();
  const [inbox, set] = useState(null);
  const [error, fail] = useState("");
  const [tab, pick] = useState("alumni");
  const [q, search] = useState("");
  const [busy, wait] = useState(false);
  useEffect(() => {
    if (admin)
      request("admin")
        .then(set)
        .catch((e) => fail(e.message));
  }, [admin]);
  async function update(action, id) {
    if (!window.confirm("Confirm " + action + " for this item?")) return;
    wait(true);
    try {
      await request("admin", { action, id });
      await refresh();
      set(await request("admin"));
      notify("Decision saved");
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  if (!admin) return <Empty>Coordinator access required.</Empty>;
  if (error) return <p role="alert">{error}</p>;
  if (!inbox) return <Empty>Loading inbox…</Empty>;
  const filtered = inbox[tab].filter((r) =>
    [r._id, r.name, r.email, r.title, r.message]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <div className="toolbar">
        <div className="tabs">
          {Object.entries({
            alumni: "Alumni",
            contact: "Inbox",
            posts: "Posts",
          }).map(([k, v]) => (
            <button
              key={k}
              aria-pressed={tab === k}
              onClick={() => {
                pick(k);
                search("");
              }}
            >
              {v} ({inbox[k].length})
            </button>
          ))}
        </div>
        <div className="filter">
          <input
            type="search"
            value={q}
            placeholder="Search by name, title or ID"
            onChange={(e) => search(e.target.value)}
          />
        </div>
      </div>
      {tab === "alumni" && (
        <p>
          Confirm identity against college records and verify ownership of the
          email address before approving a mentor.
        </p>
      )}
      <div className="card rows">
        {!filtered.length && <Empty>No items.</Empty>}
        {filtered.map((r) => {
          const action = {
            alumni: r.verified ? "revoke" : "verify",
            contact: "resolve",
            posts: r.hidden ? "restore" : "hide",
          }[tab];
          return (
            <div className="row" key={r._id}>
              <div className="grow">
                <b>
                  {r.name} · {r.email || r._id}
                </b>
                <p className="body">
                  {r.message ||
                    [r.degree, r.branch, r.gradYear, r.title, r.company, r.body]
                      .filter(Boolean)
                      .join(" · ")}
                </p>
              </div>
              <button
                className="soft small"
                disabled={busy}
                onClick={() => update(action, r._id)}
              >
                {action}
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}
