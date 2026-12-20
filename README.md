# MentorConnect

A student can bring a specific problem, find an alumnus with relevant experience, request a one-to-one session and turn the advice into a learning goal. Alumni can also answer questions, share interview experiences and mentor hackathon teams.

![MentorConnect student dashboard with recommended mentors, sessions and campus questions](docs/dashboard.png)

## Try it in five minutes

Use Node.js 24 LTS and npm. The project uses Next.js 16 App Router, React 19, MongoDB, Zod, LangGraph and Hugging Face Transformers.js. Local inference runs on the Node server using ONNX Runtime. A CPU is sufficient.

```bash
ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci
npm run dev
```

Open the app on port 3000. The first install includes an approximately 90 MB model and platform binaries. The environment variable skips optional CUDA libraries. The project also sets the npm equivalent for older installers. npm 11 may warn about the custom setting.

1. Select **AI mentor match** and try “I need help turning my first design project into a portfolio.” Open a suggestion and request a 30-minute session.
2. In **My sessions**, open an existing confirmed session. Download its calendar event or open the chat. Participants agree on a meeting place or video link themselves.
3. In **Interview hub**, practice a question, reveal the checklist and add it to **My goals**. Ask for advice in **Community Q&A** or join a team in **Hackathons**.
4. Press Ctrl+K or Cmd+K to search. Bookmark profiles and posts to revisit in **Saved**.

**The signed-out workspace is a simulation.** Its names, portraits, employers, ratings, posts, sessions and messages are fictional. Actions stay in browser storage under `mentorconnect.demo.v1`. Clear that key to reset it. No real mentor receives a demo request. Matching in the demo uses the original example corpus. The account, contact and reporting forms are hidden when the server has no campus database configuration. No sample profiles are seeded into a real college.

## Start a campus workspace

1. Start MongoDB on loopback or provision a managed MongoDB database. Use a dedicated database account restricted to this application. The app creates collection indexes on first connection.
2. Copy `.env.example` to `.env.local` and configure the values below. Generate a random signing secret locally, for example with `openssl rand -hex 32`. Keep the file private. Restart Next after configuration changes.
3. Register a student and an alumni mentor using separate browser profiles. For a pilot, check the student's college email and verify the alumnus against institutional records. A new campus begins with an empty directory.
4. Grant approval with the coordinator screen or the operator command below. The student can now request a session. The mentor accepts or declines it in **My sessions**. Acceptance opens a private conversation. The app polls every five seconds in Messages and every 30 seconds elsewhere while visible.
5. Test moderation by flagging a post. **Help & contact** files a ticket in the coordinator inbox. It does not email the team. No team photos are served.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI`, `MONGODB_DB` | Connection string and database name. Defaults to the existing `Bridge` database name. |
| `JWT_SECRET` | At least 32 characters, stable across restarts and replicas. Required with MongoDB for real accounts. |
| `NEXT_PUBLIC_HOST` | Canonical origin, including scheme. Use HTTPS in production. Used for recovery links and origin checks. |
| `CAMPUS_INVITE` | Optional shared registration code for both roles. Rotate it between pilot cohorts. |
| `STUDENT_EMAIL_DOMAINS` | Optional comma-separated exact domains, without @. When set, new student registrations require an eight-digit email code, valid for ten minutes and five attempts. Existing accounts need a separate review. |
| `EMAIL_USER`, `EMAIL_PASS` | Gmail address and app password for student codes and password resets. Reset links expire after 15 minutes. Live delivery requires SMTP access. |
| `CAMPUS_ADMIN_IDS` | Comma-separated MongoDB account IDs allowed to open **Coordinator**. Use trusted database records to identify staff. Never grant access based only on a submitted name or email. |
| `ENABLE_COACH`, `OPENAI_API_KEY`, `OPENAI_MODEL` | Optional external coaching. Disabled by default. The model defaults to `gpt-4.1-mini`. Local matching works without these. |

**Important for a pilot** — Leaving both campus restrictions blank allows open student registration. Before sharing a link, restrict enrollment and confirm the institution's data policy. A shared code alone cannot establish individual identity. Use separate databases for separate institutions.

### Coordinator operations

From a trusted database client, look up the verified staff account's `_id` in `StudentData` or `AlumniData`. Set `CAMPUS_ADMIN_IDS` and restart. Staff can approve and revoke alumni, resolve tickets and hide or restore posts. Check alumni records and email ownership out of band before approval. Approval verifies membership. The app does not independently validate an employer or skill.

Operators with database access can also run these commands from the repository root. The script reads `.env.local` if present.

```bash
npm run verify -- alumnus@example.edu
npm run verify -- alumnus@example.edu --revoke
```

The previous account collection names and bcrypt hashes are retained. Back up before migration. Normalize legacy emails to lowercase and resolve duplicates within each role before creating the unique indexes. Review previously registered students and approve existing alumni explicitly. Old sessions and reset links need to be renewed. The former per-action API routes have been replaced.

## How the AI works

**Dashboard and directory.** Dashboard recommendations use overlapping interests. Directory filters use keyword and skill matches. This keeps ordinary browsing fast. The explicit AI match action uses a different ranking path.

**Local semantic search.** [lib/embeddings.mjs](lib/embeddings.mjs) loads a pinned ONNX export of [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) and its tokenizer from `@xcidos/genesis-memory-model` (Apache-2.0). Transformers.js uses attention-masked mean pooling and L2 normalization to produce 384-dimensional vectors. The server batches 16 texts at a time, truncates to 128 tokens and caches up to 1,200 document vectors in memory. There is no model download at request time.

**Ranking and retrieval.** [lib/guide.mjs](lib/guide.mjs) runs a LangGraph workflow. It ranks verified mentors by 84% cosine similarity, 10% exact skill signal and 6% experience capped at eight years. The weights are starting assumptions. Scores are not probabilities. It separately retrieves up to three relevant community sources. Sources can include the first reply for retrieval. Review match quality and exposure across disciplines before changing the weights.

**Optional retrieval-augmented coaching.** With coaching enabled and the student opted in, the graph can ask OpenAI to propose one goal using only author-approved matching post excerpts. The request contains the student's query, numbered titles and body excerpts. It excludes private chats, account fields and replies. The app screens for some personal details, validates the function call and source number, and requires a student click to save the goal. No automated screening guarantees anonymity or factual accuracy. If the model declines, fails or has no permitted evidence, local results remain available.

**MCP learning lab.** Run `npm run mcp` with an MCP client using stdio, or configure the client to run `node scripts/mcp.mjs` from the repository root. Call `find_mentors` with `{"goal":"Cloud deployment"}`. This tool uses the demo directory only and has no account-writing capability.

## Validation and deployment

| Command | What it checks |
| --- | --- |
| `npm run lint` | ESLint and Next.js rules |
| `npm test` | Permissions, sessions, reversible actions, profile restrictions, five ranking examples, model output validation and a real MCP client/server round trip |
| `npm run build` | Production compilation and route generation |
| `npm run test:live` | Starts the production build on port 3317. Requires local MongoDB on 127.0.0.1 port 27017. Creates and drops its own random test database. Exercises email codes with a test callback, verification, private chat isolation, community actions, moderation and local AI. Does not send mail. |
| `npm start` | Serve a completed production build on Node.js |

Use a Node host with native ONNX support and sufficient memory for the model. Run the locked install and build commands above, then run `npm start` behind HTTPS. Configure the proxy to preserve the host, set a trustworthy real-client IP header and enforce body limits. Keep secrets in the hosting provider's secret store. Use persistent MongoDB with backups. The local cloud onboarding database is an in-memory MongoDB-compatible Java server and loses data on restart.

### Vercel deployment

Use the Next.js preset with Node.js 24, the repository root and the standard build command. Set `ONNXRUNTIME_NODE_INSTALL_CUDA=skip` in the build environment to use CPU inference. A public demo requires no student data, external model key or database. Start with the demo and confirm that `/api/workspace` returns `demo: true` and `configured: false` in a signed-out browser. Test **AI mentor match** with “Portfolio review”.

For an accountless Vercel deployment, the owner must claim the project before the provider deadline. Keep the claim link private. After claiming, confirm the project's production domain and connect the GitHub repository under the project's Git settings for automatic releases from `main`.

For campus use, configure a persistent MongoDB service accessible from the hosting region. Set the production-only signing key, canonical origin, registration restrictions, coordinator IDs and email credentials in Vercel settings before redeploying. Keep production secrets and data out of preview deployments. Test the full student and alumni flow with controlled accounts before inviting the college.

Before admitting a full campus, verify email and recovery with a test mailbox, exercise the live flow on staging, agree on moderation and deletion procedures, and test concurrent bookings. The current pilot uses document revisions for conflicting edits, bounded snapshots (1,000 verified IDs, 200 posts and 100 sessions per user), process-local throttling and polling. It does not guarantee atomic conflict detection across separate bookings. For larger cohorts, add paginated queries, atomic slot reservations, shared rate limits, separately indexed messages and a persistent vector index. Benchmark the new index against the local ranking tests before switching.

### Code and learning references

- [app/Workspace.js](app/Workspace.js) coordinates browser navigation and demo isolation. [lib/actions.mjs](lib/actions.mjs) defines allowed changes. [lib/mongodb.js](lib/mongodb.js) scopes database reads and checks revisions.
- [app/api](app/api) contains account, workspace, AI and coordinator handlers. [tests](tests) and [scripts/check-live.mjs](scripts/check-live.mjs) show how to test them.
- [CNCF mentoring initiatives](https://github.com/cncf/mentoring), [Hugging Face Transformers.js](https://github.com/huggingface/transformers.js), [Sentence Transformers](https://github.com/UKPLab/sentence-transformers), [LangGraph.js](https://github.com/langchain-ai/langgraphjs) and [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) provide background for the project.
