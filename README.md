# MentorConnect

MentorConnect connects students with verified alumni at one institution. A student can describe a goal, see available mentors, request a session and keep working with the mentor in private chat. Alumni control what they offer and when they appear in search.

![MentorConnect sign-in page with student and alumni roles](docs/sign-in.png)

## First accounts

1. Choose **Create an account**, select **Student** or **Alumni mentor**, and register. The app signs you in and opens a three-step profile. Returning users choose the same role at sign-in. An unfinished profile opens again on the next login.
2. Students enter their education, target role, current and desired skills, goals and meeting preferences. The dashboard shows up to three recommendations. **Find mentors** provides detailed filters and saved searches. **AI mentor match** accepts a question and returns up to four available mentors plus relevant campus discussions.
3. Alumni enter their degree, graduation year, current work, projects, skills and interests. Select services and meeting modes, then opt in to accepting new mentees. A coordinator must verify the profile before it appears. Alumni can pause new requests from the dashboard.
4. The student proposes a 30-minute session for a service and mode the mentor offers. A request includes the student's name, branch, target role, learning interests and discussion topic. The mentor can accept or decline it in **My sessions**. Acceptance opens private chat and calendar export. Participants arrange a call or meeting themselves. Choosing **Email** shares both email addresses after acceptance.
5. After the scheduled end, the student can submit one rating. A mentor can report a referral to their current employer. It counts once the student confirms it. The system records the employer at referral time. This is participant confirmation, not proof of a job offer.

A new installation starts empty. Registration, profiles, messages, bookmarks, searches, sessions, goals and community activity use MongoDB. Only tests use synthetic accounts. If no alumni are eligible, students see an empty state.

## Run locally

Use Node.js 24 LTS, npm and MongoDB 8 on loopback or a managed MongoDB database. Next.js 16 and React 19 serve the web app. Transformers.js and ONNX Runtime run the embedding model on the server CPU. The locked install includes the model and platform binaries.

```bash
ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci
cp .env.example .env.local
```

Set `MONGODB_URI`, `MONGODB_DB` and a stable random `JWT_SECRET` in the private file. Generate a secret with `openssl rand -hex 32`. Keep secrets out of Git and client-side variables. Start MongoDB before serving the app.

```bash
npm run dev
curl http://localhost:3000/api/health
```

Open [localhost:3000](http://localhost:3000) and register two accounts in separate browser profiles. Health returns HTTP 200 when the key and database are configured and MongoDB responds. The signed-out workspace returns `me: null`. A missing database or signing key leaves account services unavailable.

### Verify alumni

Check identity, email ownership and college records before approval. Use an operator terminal with access to the intended database. These commands read `.env.local` when present.

```bash
npm run verify -- alumnus@example.edu
npm run verify -- alumnus@example.edu --revoke
```

For the web interface, look up a trusted staff account's MongoDB `_id` in `StudentData` or `AlumniData`. Set `CAMPUS_ADMIN_IDS` and restart the app. The **Coordinator** page supports approval, revocation, contact tickets and moderation. Revoke approval before correcting verified academic details, then review the revised profile. Verification covers alumni identity. The employer, projects and skills are self-reported.

### Community

Students and verified alumni can ask questions, post replies, vote, form hackathon teams, save posts and track learning goals. Verified alumni can publish interview experiences. The interview practice prompts include self-assessment checklists. Use **Help & contact** to send a ticket to the coordinator inbox. The contact page has no team photos. Use Ctrl+K or Cmd+K to search people, posts and sessions.

## How matching works

**Eligibility comes first.** [Search](lib/search.mjs) checks authentication and onboarding, joins alumni with the approval collection and excludes paused profiles and the caller. [Filter validation](lib/profile.mjs) and [ranking rules](lib/ranking.mjs) run on the server. Any required filter can exclude a profile regardless of its semantic score.

| Search control | Meaning |
| --- | --- |
| Branch, degree, graduation year, employer, title, industry, city, country | Exact normalized values. Suggestions come from available alumni. Graduation year represents the graduating batch. |
| Experience, skills, project, club | Inclusive year bounds, all listed skills, a project substring and an exact shared activity or interest name. |
| Learning gap | At least one desired skill the student does not already list. |
| Service and meeting mode | Offered support such as mock interviews or project guidance, plus chat, virtual coffee, email or an in-person meeting. |
| Active this week and response rate | Activity in the last seven days. Response rate above 80% requires actual requests. Accepted and declined requests count as answers. Unanswered cancellations are excluded. |
| Reviews and referrals | Filter on average rating, a service with a review of at least four stars, or confirmed referrals. A company filter restricts referral counts to that employer. |
| Shared interests | At least one club, sport or interest in common. |

Use the goal box for related roles and open-ended needs. For example, “product management” can surface a product owner or technical program manager. Use **Job title** for an exact title. Results are ranked before pagination, with 12 results per page. Each account can save ten searches. Opening one runs the filters against the current directory.

**Local AI.** [The embedding module](lib/embeddings.mjs) loads the bundled [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) ONNX export and tokenizer from `@xcidos/genesis-memory-model`. Mean pooling and L2 normalization yield 384 numbers per profile. The model reads up to 128 tokens. Mentor edits refresh the stored vector in MongoDB. Search compares it with the student's profile using cosine similarity. When the student asks a specific question, the similarity term uses 90% question and 10% profile. The final score also considers skills, related roles, employer, activity, interests, branch, experience and meeting preferences. Profile bonuses have less influence when a specific question is supplied. Cards explain concrete overlaps. These weights are heuristics and should be evaluated with campus feedback.

**Retrieval and coaching.** [LangGraph](lib/guide.mjs) retrieves up to three relevant community posts. Optional coaching requires server enablement, a student opt-in and author permission on the source post. The external request includes the student's question and selected post titles and excerpts. It excludes private messages and profile records. A validated function call can propose a goal. The user chooses whether to save it. Review generated guidance and avoid personal information. Local matching needs no paid API.

**MCP.** An MCP client can launch `node scripts/mcp.mjs` over stdio from the repository root. The read-only `find_mentors` tool accepts a goal and a caller-supplied shortlist of up to 100 consenting profiles with name, title, skills, bio and years. It has no campus database access.

## Deploy a campus instance

[Create a Render service from this repository](https://render.com/deploy?repo=https://github.com/girish-5957/MentorConnect-V2) · [Blueprint](render.yaml) · [Render documentation](https://render.com/docs/blueprint-spec) · [MongoDB Atlas](https://www.mongodb.com/docs/atlas/getting-started/)

1. Use a college-controlled hosting account and a persistent database for this institution. Create a dedicated database user with access limited to the intended database. Restrict network access to trusted deployment addresses. Configure backups and rehearse a restore.
2. Import the GitHub repository as a Render Blueprint. The blueprint starts a Node web service, prompts for `MONGODB_URI` and `CAMPUS_INVITE`, generates a signing key and checks `/api/health`. Supply a private invite value. It uses the `MentorConnect` database. The free service is a starting size for evaluation, may sleep and has resource and SMTP restrictions. Select capacity and mail access suitable for the college before enrolling students. Review any charges in the provider account.
3. Set the canonical HTTPS origin, approved student domains, mail credentials and coordinator IDs. Redeploy. Test signup, email verification, password reset, approval, matching, booking and moderation with controlled accounts before sharing the URL.
4. For another Node host, run the locked install above, `npm run build` and `npm start -- --hostname 0.0.0.0`. Use a reverse proxy with HTTPS, request size limits, trusted client IP headers and rate limits. Keep production credentials separate from development and pull request deployments.

| Setting | Purpose |
| --- | --- |
| `MONGODB_URI`, `MONGODB_DB` | Persistent database connection and name. The code defaults to the legacy name `Bridge` when no name is supplied. |
| `JWT_SECRET` | At least 32 characters, stable across releases and replicas. Production session cookies are Secure, HttpOnly and SameSite Lax. |
| `NEXT_PUBLIC_HOST` | Canonical origin including scheme, for password reset URLs and origin checks. |
| `CAMPUS_INVITE` | Shared enrollment code for both roles. Rotate between cohorts. |
| `STUDENT_EMAIL_DOMAINS` | Comma-separated exact domains without @. When configured, a new student must supply an eight-digit email code within ten minutes and five attempts. |
| `EMAIL_USER`, `EMAIL_PASS` | Gmail sender and app password for verification and recovery. Reset links expire in 15 minutes. The host must allow outbound SMTP. |
| `CAMPUS_ADMIN_IDS` | Comma-separated trusted account IDs for the coordinator interface. |
| `ENABLE_COACH`, `OPENAI_API_KEY`, `OPENAI_MODEL` | Optional OpenAI coaching. Disabled by default. |

**Enrollment and privacy.** Leaving both enrollment settings blank permits open student registration. A shared invite alone does not verify a student's identity. Use college email verification or an institutional identity system before broader rollout. Agree on consent, retention, moderation, deletion and escalation procedures with the college. Each institution needs a separate database.

**Existing installations.** Back up first. Normalize legacy emails to lowercase and resolve duplicates within each role before creating unique indexes. Existing users without a completed profile will be prompted at login. Review existing student access and alumni approvals. Check legacy accepted bookings for overlaps and backfill their minute slots before relying on the new unique indexes. The account collections and bcrypt hashes are retained.

## Verification and operating limits

| Command | Checks |
| --- | --- |
| `npm run lint` | ESLint and Next.js rules |
| `npm test` | Profile permissions, hard filters, saved searches, role matching, session rules, local embeddings, model output validation and MCP |
| `npm run build` | Optimized Next.js production build |
| `npm run test:live` | Uses the built app on loopback port 3317 and local MongoDB on port 27017. Creates and drops its own random database. Covers registration codes via a test callback, verification, access controls, private messaging, overlapping bookings, referrals, moderation and ranking over 1,000 synthetic records. Sends no mail. |
| `npm audit` | Known advisories for the locked dependency tree |

The size test checks correctness for a single directory. It does not measure campus traffic capacity. MongoDB enforces unique accepted minute slots for each participant. Document revisions detect conflicting edits. Workspace snapshots currently include 200 recent posts and 100 sessions per user. Chats use polling. Account attempts have shared MongoDB counters, while general request throttling is per process. Search computes exact vector similarities in Node over eligible candidates. Before scaling, benchmark realistic concurrent requests, add paginated conversation history and consider an indexed vector search service if measurements justify it.
