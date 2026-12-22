<div align="center">

# MentorConnect

**Campus mentorship for students and verified alumni**

Find a mentor for a specific challenge, book a conversation and turn the advice into a learning goal.

[Product tour](#product-tour) · [How matching works](#how-matching-works) · [Local setup](#local-setup) · [Campus deployment](docs/deployment.md) · [Testing](#testing)

**[Open MentorConnect](https://mentorconnect-y6qq.onrender.com/)**

Registration requires a campus invite code. The first visit after inactivity may take about a minute.

</div>

![Student dashboard with three recommended mentors, match reasons, an upcoming session and campus questions](docs/dashboard.png)

*Screenshots show the application running with fictional accounts in an isolated test database. A new campus directory starts empty.*

## Product tour

A student preparing for a backend interview can search for alumni who offer mock interviews and teach a missing skill such as SQL. They can compare the reasons for each match, propose a 30-minute session and continue the conversation in private chat after acceptance.

| Role | What you can do |
| --- | --- |
| **Student** | Describe career goals, find available alumni, save searches and profiles, request sessions, track goals and rate sessions. |
| **Alumni mentor** | Publish expertise and project experience, choose services and meeting modes, control availability, review requests and share interview experiences. |
| **Coordinator** | Verify alumni against college records, revoke approvals, moderate discussions and resolve contact tickets. |

The campus community also supports questions and answers, company-specific interview reports, practice prompts and hackathon team formation. Press **Ctrl+K** or **Cmd+K** to search across mentors, posts and sessions.

<details>
<summary>Explore the account, directory and matching screens</summary>

### Role-based sign-in
![Sign-in with separate Student and Alumni mentor choices](docs/sign-in.png)

### Mentor directory
![A backend interview search with two active filters and three eligible mentors](docs/discover.png)

### AI mentor match
![A payment API question with ranked mentors and reasons for each recommendation](docs/matching.png)

</details>

## How matching works

1. **Check eligibility.** The server requires a completed account. A mentor must have an approved alumni record, a completed profile and availability for new mentees.
2. **Apply hard filters.** Select a branch, degree, graduation year, company, job title, industry, experience range, city, country, skill set, project, service or meeting mode. Students can also require skill gaps, shared interests, recent activity, response rate, reviews or confirmed referrals.
3. **Rank by meaning.** A local MiniLM model represents mentor expertise and student goals as vectors. If the student asks a question, the question contributes 90% of the semantic similarity term and the profile contributes 10%. Additional signals account for relevant skills, related roles and mentoring preferences.
4. **Explain the shortlist.** The dashboard returns up to three recommendations. **AI mentor match** returns up to four and retrieves related campus posts. **Find mentors** ranks the full eligible directory before pagination.

For example, a goal of *product management* can surface a product owner. The **Job title** filter requires an exact normalized title. Students can save up to ten searches and rerun them against current availability.

[Read the ranking logic, privacy boundaries and evaluation notes](docs/matching.md)

## Architecture

```mermaid
flowchart LR
    Browser[Student, mentor or coordinator] -->|HTTPS| App[Next.js web app and API]
    App -->|Accounts, bookings, messages| DB[(MongoDB)]
    App -->|Goals and expertise| Model[MiniLM on CPU]
    Model -->|Mentor vectors| DB
    App --> Graph[LangGraph retrieval]
    Graph -->|Opt-in coaching| Coach[OpenAI]
    App -->|Optional codes and reset links| Mail[Email provider]
```

| Layer | Implementation |
| --- | --- |
| Application | Next.js 16 App Router, React 19, JavaScript and Node.js 24 |
| Data | MongoDB driver, indexed collections, document revision checks and unique booking slots |
| Authentication | bcrypt, signed HttpOnly session cookies, Zod validation and server-side roles |
| AI | Hugging Face Transformers.js, ONNX Runtime, MiniLM and LangGraph |
| Hosting | Render Node web service and MongoDB Atlas, with an optional HTTPS mail provider |

Student matching runs locally on the application server without a paid model key. External coaching is disabled by default.

## Local setup

Install **Node.js 24 LTS**, npm and **MongoDB 8**. Start MongoDB on loopback port 27017 or use a dedicated development database.

```bash
git clone https://github.com/girish-5957/MentorConnect-V2.git
cd MentorConnect-V2
ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci
cp .env.example .env.local
openssl rand -hex 32
```

Set `JWT_SECRET` in `.env.local` to the generated value. Check `MONGODB_URI` and `MONGODB_DB`. The example selects the local `MentorConnect` database. Keep the file private.

```bash
npm run dev
```

Open [localhost:3000](http://localhost:3000). Check [database readiness](http://localhost:3000/api/health) if sign-in is unavailable.

### Try the first mentoring session

1. Use separate browser profiles to register a **Student** and an **Alumni mentor**. Complete each three-step profile.
2. On the mentor account, offer a service, choose a meeting mode and enable **Accept new mentees**.
3. Approve the local test mentor with the command below. Substitute the registered address. For real alumni, verify identity and email ownership against college records first.

   ```bash
   npm run verify -- alumnus@example.edu
   ```

4. Open **Find mentors** as the student. Request a session, then accept it under **My sessions** as the mentor. Check private chat and calendar export.

## Campus deployment

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/girish-5957/MentorConnect-V2)

[Deploy to Render](https://render.com/deploy?repo=https://github.com/girish-5957/MentorConnect-V2) using the [Blueprint](render.yaml). It creates an invite-only service and generates a session signing key. You supply the Atlas connection string privately in Render and allow the service's outbound IP ranges in Atlas.

**Before inviting students**, follow the [deployment and operations guide](docs/deployment.md) to assign a coordinator, set up email, check privacy settings, verify the public URL and test both roles. Each institution should have its own database.

For an existing service, check [GitHub auto-deploy settings](docs/deployment.md#updates-from-github), [verify email delivery and password recovery](docs/deployment.md#enable-mail-in-stages-on-render-free), then [configure optional AI coaching](docs/deployment.md#6-enable-optional-ai-coaching).

## Testing

Run from the repository root. The integration suite requires a running local MongoDB and a completed production build.

| Command | Coverage |
| --- | --- |
| `npm run lint` | ESLint and Next.js rules |
| `npm test` | Profile permissions, filters, ranking, bookings, email handling and MCP |
| `npm run build` | Production compilation and route generation |
| `npm run test:live` | Launches the built app on loopback port 3317, creates an isolated MongoDB database, exercises two-sided sessions, moderation, invitation checks, simulated email verification, single-use password recovery, simulated OpenAI coaching and a 1,000-profile ranking scenario, then removes the database |
| `npm run check:deployment -- https://your-service.onrender.com` | Checks the deployed home page, database readiness, registration policy, recovery and coaching configuration, and signed-out directory protection without creating accounts |
| `npm audit` | Dependency advisories for the locked install |

## Code map

- [Application routes](app/api) handle accounts, workspaces, mentor discovery, coaching and moderation.
- [Profile definitions](lib/profile.mjs) validate onboarding and search inputs.
- [Search](lib/search.mjs) and [ranking](lib/ranking.mjs) implement mentor eligibility and scoring.
- [Workspace actions](lib/actions.mjs) and [persistence](lib/mongodb.js) enforce permissions, booking rules and data access.
- [Tests](tests) and [integration checks](scripts/check-live.mjs) document expected behavior.
