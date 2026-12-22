# Launch MentorConnect on Render and MongoDB Atlas

[Project overview](../README.md) · [Render Blueprint](../render.yaml) · [Matching and privacy](matching.md)

This guide sets up one institution with a public HTTPS sign-in page and invitation-only enrollment. The application uses one Node.js web service and an Atlas database. Keep deployment credentials, database passwords and invite codes out of commits, screenshots and support tickets.

## 1. Prepare Atlas

1. In [MongoDB Atlas](https://cloud.mongodb.com/), choose a college-controlled project and cluster, or [create a cluster](https://www.mongodb.com/docs/atlas/getting-started/). Choose a region close to the Render service. Check the cost and backup options before provisioning.
2. Under **Database Access**, create a dedicated application user. Grant `readWrite` on **MentorConnect** only. This permits the application to create its collections and indexes. Your Atlas dashboard login is separate from this database user.
3. Open **Connect → Drivers → Node.js**. Copy the `mongodb+srv://` connection string into a private password manager. Replace the username and password placeholders. Percent-encode reserved characters in the credentials. Preserve the connection options Atlas supplies.
4. Keep the Atlas [IP access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/) restricted. You will add the service's outbound ranges in step 2. Do not open the cluster to `0.0.0.0/0`.

## 2. Create the web service

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/girish-5957/MentorConnect-V2)

1. Open the button above or select **New → Blueprint** in [Render](https://dashboard.render.com/). Authorize the GitHub repository if prompted. Select `girish-5957/MentorConnect-V2`, the `main` branch and the repository-root `render.yaml`.
2. Review the service and plan. Enter the Atlas URI as `MONGODB_URI` in Render. The Blueprint generates separate values for `JWT_SECRET` and `CAMPUS_INVITE` on first creation. The application database is `MentorConnect`. If updating an existing service, check its existing values.
3. As soon as the web service appears, open **Connect → Outbound** on its details page. Copy **all** listed CIDR ranges into Atlas **Network Access → IP Access List**. [Render's regional ranges](https://render.com/docs/outbound-ip-addresses) are shared, so keep the database user narrowly scoped. Use dedicated networking if your college requires it.
4. Wait for the Atlas entries to become active. The initial health check may fail until Atlas accepts connections. If the deployment has already failed, use **Manual Deploy → Deploy latest commit** after fixing access.
5. When Render reports **Live**, copy the HTTPS address from that service. The dashboard provides the actual URL. Verify it before circulating it.

The Blueprint uses Render Free for evaluation. [Free web services](https://render.com/docs/free) spin down after 15 idle minutes and block outbound SMTP ports. Choose an always-on plan with sufficient memory for server-side AI, test expected traffic and confirm database backups before campus-wide rollout. Review costs with the institution.

### Updates from GitHub

Open the existing **web service → Settings → Build & Deploy**. Check the repository, branch and **Auto-Deploy**. With `main` and **On Commit**, a push or merge to `main` triggers a build. Wait for **Live** in Events and compare the commit with GitHub. A local commit, a push to a different branch or a failed build won't update the live application. [Render documents the other trigger modes](https://render.com/docs/deploys#configuring-auto-deploys).

Blueprint sync controls changes to `render.yaml` separately. If Blueprint sync is manual, sync the latest Blueprint before editing coaching settings on older deployments. The current Blueprint leaves optional mail and coaching settings in the service dashboard. [Render preserves existing variables omitted from a Blueprint](https://render.com/docs/blueprint-spec#environment-variables). Enter secret values directly under **Environment** and deploy the changes. Keep the existing database URI, signing key and invitation code intact.

## 3. Verify the release

Run from a checkout with Node.js 24. Substitute the real HTTPS origin from Render.

```bash
npm run check:deployment -- https://your-service.onrender.com
```

The check sends signed-out GET requests. It confirms the app title, database readiness, an empty guest session, an enrollment restriction and HTTP 401 for anonymous mentor discovery. It also reports whether recovery and coaching settings are present. It reads no credentials and creates no accounts. A configured flag cannot verify delivery, billing or API permissions. If the service is waking up, wait for startup and retry.

| Endpoint | Expected result |
| --- | --- |
| `/` | MentorConnect sign-in page |
| `/api/health` | HTTP 200 with `{"ready":true}` |
| `/api/workspace` | `me` is null, `configured` is true, and `invite` is true for a new Blueprint |
| `/api/matches` | HTTP 401 when signed out |

## 4. Assign a coordinator and admit the first mentors

1. The operator can retrieve **only the campus invite** for distribution from the Render service's **Environment** page. Share it privately with the first trusted participants. Never share the service signing key or database URI.
2. Register a trusted coordinator using the student role and complete the profile. Verify the person's identity independently.
3. In the Atlas data browser, find that account in `MentorConnect.StudentData`. Copy just the 24-character hexadecimal `_id` into `CAMPUS_ADMIN_IDS` in Render. Save and redeploy. Additional staff IDs can be comma-separated.
4. Sign in as the coordinator. Open **Coordinator → Alumni**. An alumnus must finish onboarding before they appear for review. Confirm college records and email ownership before approval. The verification badge covers alumni membership. Employers and skills are self-reported.
5. Ask an approved mentor to enable **Accept new mentees** and select at least one service and meeting mode. The directory stays empty until someone meets all three conditions.

Operators with a trusted terminal and a private database configuration can also use these commands. Confirm the selected database first.

```bash
npm run verify -- alumnus@example.edu
npm run verify -- alumnus@example.edu --revoke
```

Revoke approval before changing verified academic details. Review the corrected record before approving it again.

## 5. Set up email and enrollment

A campus invite limits registration but does not prove identity. The initial invite-only pilot works without email. Password recovery and student mailbox verification require a working sender.

- **Render Free** supports outbound HTTPS. To use [Resend](https://resend.com/docs/api-reference/emails/send-email), verify a sending domain and set `RESEND_API_KEY` and `EMAIL_FROM`. The app sends the recipient, subject and message body, including the verification code or reset link, to the configured mail provider. Obtain institutional approval for the provider.
- **Hosts with outbound SMTP** can use `EMAIL_USER` and a Gmail app password in `EMAIL_PASS`. Leave `RESEND_API_KEY` unset for this option. An explicitly configured Resend key takes priority.
- **Student verification** is enabled by setting `STUDENT_EMAIL_DOMAINS` to exact comma-separated domains without `@`. Test delivery before enabling the restriction. New students must enter an eight-digit code within ten minutes and five attempts. The campus invite remains required when configured.
- **Recovery links** use `NEXT_PUBLIC_HOST` when set, otherwise Render's `RENDER_EXTERNAL_URL`. For a custom domain, set `NEXT_PUBLIC_HOST` to the canonical HTTPS origin and rebuild. Reset links expire in 15 minutes.

Leaving both `CAMPUS_INVITE` and `STUDENT_EMAIL_DOMAINS` blank opens student signup. Review existing accounts separately when changing enrollment rules.

### Enable mail in stages on Render Free

1. In [Resend Domains](https://resend.com/domains), add a domain or subdomain you control. Ask campus IT to publish the DNS records shown by Resend if the college manages DNS. Wait for verification. You can use a dedicated sending subdomain such as `notify.example.org` even if students have addresses at `students.example.edu`. The default Resend test sender can only send to the address on your Resend account.
2. Create a [sending-only API key](https://resend.com/api-keys) scoped to that domain. In the existing Render service's **Environment**, add `RESEND_API_KEY` and set `EMAIL_FROM` to a sender on the verified domain, for example `MentorConnect <hello@notify.example.org>`. Save and deploy. Leave the student domain restriction unset for this first test.
3. Use **Forgot password?** with an existing test account you control. Choose its original role. Check the inbox, spam folder and Resend delivery events. Confirm that the link points to your service, change the password and sign in again. The app deliberately gives the same acknowledgement for an unregistered address.
4. After successful delivery, set `STUDENT_EMAIL_DOMAINS` to the exact student domain or list of domains and deploy again. Test **Create account → Student → Send code** with a new approved mailbox and the campus invite. Check rejection of an unrelated domain. Existing accounts are unaffected. Mentors still require coordinator approval.

## 6. Enable optional AI coaching

1. Confirm institutional consent for sending questions and approved excerpts to OpenAI. Set up [API billing](https://platform.openai.com/settings/organization/billing/overview) separately from any ChatGPT subscription. Use a dedicated project, monitor usage and configure budget alerts. Alerts do not cap spending.
2. Create a [project API key](https://platform.openai.com/api-keys) with access to Chat Completions. In the Render service's **Environment**, add `OPENAI_API_KEY`, set `ENABLE_COACH=true` and save and deploy. The default model is `gpt-4.1-mini`. An override must support strict function calling.
3. Publish a non-sensitive community post containing practical advice, such as a SQL practice plan. Select the option allowing excerpts to be shared with OpenAI. As a student, open **AI mentor match**, ask for help with the same topic and opt in to coaching. Check the cited post before saving a suggested goal.
4. If none of the top three posts has an eligible excerpt, the question stays local. If generation fails, local results still work. Check the service logs for the provider HTTP status. A 401 can indicate invalid credentials and a 429 can indicate quota or rate limits. Set `ENABLE_COACH=false` and redeploy to stop external coaching without affecting matching.

## Configuration reference

| Setting | Handling |
| --- | --- |
| `MONGODB_URI` | Private Atlas connection string. Enter it directly in Render. |
| `MONGODB_DB` | Blueprint and example use `MentorConnect`. The application retains `Bridge` as the legacy fallback when omitted. |
| `JWT_SECRET` | At least 32 characters. Keep stable across restarts and replicas. Rotation invalidates existing sessions. |
| `CAMPUS_INVITE` | Shared enrollment code. Rotate between cohorts. |
| `CAMPUS_ADMIN_IDS` | Comma-separated trusted staff account IDs. No account gains admin privileges automatically. |
| `STUDENT_EMAIL_DOMAINS` | Optional new-student email restrictions. Configure mail first. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Optional HTTPS mail credentials and verified sender. |
| `EMAIL_USER`, `EMAIL_PASS` | Optional Gmail SMTP credentials. |
| `NEXT_PUBLIC_HOST` | Public canonical origin. Never store a secret in a public variable. |
| `ENABLE_COACH`, `OPENAI_API_KEY`, `OPENAI_MODEL` | Optional external coaching. The app defaults to off. The default model is `gpt-4.1-mini`. |

## Pilot acceptance checklist

- [ ] Register a student and a mentor in different browser profiles. Confirm that an incorrect invite fails.
- [ ] Check that a pending mentor stays hidden. Approve the mentor, test search, then pause and resume their availability.
- [ ] Search by a target role and a different short-term goal. Inspect the recommendation reasons.
- [ ] Request and accept a 30-minute session. Verify that private chat works for both participants and stays hidden from a third account.
- [ ] Test email codes and password recovery in controlled mailboxes when enabled.
- [ ] File a contact ticket and verify that the coordinator can resolve it.
- [ ] Restart the service and check that accounts, bookings and messages persist.
- [ ] Establish campus policies for consent, moderation, retention, data deletion, backups and incident response.

## Operations and troubleshooting

| Symptom | What to check |
| --- | --- |
| Deployment stays unhealthy | Check `MONGODB_URI`, database permissions, all current Render outbound ranges in Atlas and a stable signing key. A database ping failure returns HTTP 503. |
| Login works but no mentors appear | Check completed onboarding, approval, availability and the current filters. |
| Email requests fail | Check the sender domain, API key, the HTTPS origin and the hosting plan's SMTP rules. |
| Requests become slow or the process restarts during AI use | Inspect memory, CPU and cold starts in Render metrics. The model runs in the web process. |
| A release breaks the app | Review Render logs, roll back to a known working deployment, and repeat the release checks. Code rollback does not restore the database. |

MongoDB enforces unique accepted minute slots for both participants. Document revisions detect conflicting edits. Current workspace snapshots include 200 recent posts and 100 sessions per account. Chat uses polling. Account attempt counters live in MongoDB, while general request throttling is process-local. Load-test your expected peak before expanding the pilot.

For legacy installations, take a backup and rehearse a restore. Normalize email addresses, resolve duplicates within each role and review old approvals. Check historical bookings for overlaps and backfill accepted minute slots before relying on the new indexes. Keep development and production data separate.
