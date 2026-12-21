# Mentor matching and privacy

[Back to MentorConnect](../README.md) · [Deployment guide](deployment.md)

## From a question to a shortlist

Consider a student aiming for a product management role who needs help deploying a web application today. Their dashboard uses their ongoing learning goals. Asking for deployment help changes the ranking so an infrastructure specialist can rise to the top. A hard requirement such as **Mock interview** still excludes mentors who do not offer it.

The [search service](../lib/search.mjs) checks the caller's status, joins completed alumni profiles with coordinator approvals, and filters out paused mentors and the caller. It loads engagement statistics from session records. The [ranking module](../lib/ranking.mjs) applies the remaining requirements and scores eligible mentors.

| Signal | Interpretation |
| --- | --- |
| Education and employment | Exact normalized branch, degree, graduation year, company, title and industry. Graduation year identifies a batch. |
| Location | Exact normalized city and country. In-person availability is a separate requirement. |
| Skills, projects and interests | Every required skill must match. Project text supports substring search. Club and interest names match after normalization. |
| Skill gap | The mentor knows at least one skill the student wants to learn and does not already list. |
| Activity and response | Active means seen within seven days. The response filter requires a rate above 80%. Acceptances and declines count as answers. A cancellation before any answer does not count. |
| Rating | Only the student on an accepted session can rate it, once the scheduled end time passes. A service endorsement requires a rating of at least four for that service. |
| Referrals | The mentor records the employer and the student confirms the referral. Filtering by company limits the referral count to that employer. This signal records participant testimony. |
| Common ground | The two profiles share a club or interest. Both people can use this as a conversation starter. |

## Vector search

[Transformers.js](https://huggingface.co/docs/transformers.js/) runs the bundled [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) ONNX model on the server CPU. The [encoder](../lib/embeddings.mjs) uses up to 128 tokens, attention-masked mean pooling and L2 normalization to produce a 384-dimensional vector. The model and tokenizer come from the locked `@xcidos/genesis-memory-model` package.

Mentor profile edits regenerate a vector stored in MongoDB. Queries compute cosine similarity in Node over eligible profiles. The API omits vectors, email addresses and credentials from mentor cards.

| Input | Semantic similarity term |
| --- | --- |
| Profile only | Cosine similarity between the student's goals and the mentor's expertise |
| Explicit question | 0.9 × question similarity + 0.1 × profile similarity |

The ranking function combines that term with evidence such as relevant skills, role families, employer, interests and service preferences. Explicit questions reduce the influence of general profile bonuses. Scores are heuristics. They do not estimate the probability of a successful relationship.

The directory returns 12 results per page. Alternative sorts prioritize experience, rating or confirmed referrals. Match explanations describe profile evidence, such as a skill or shared branch.

## Data boundaries

- A booking request includes the student's name, branch, target role, desired skills and topic. Private chat opens on acceptance. Selecting **Email** shares addresses with the two participants after acceptance.
- [LangGraph](../lib/guide.mjs) retrieves up to three relevant campus discussions. Retrieval can use the first reply. External coaching requires server configuration and user opt-in. Only author-approved post titles and body excerpts can accompany the question. Profile records, chat histories and replies stay outside that request.
- Generated goal proposals must pass schema and source checks. The user chooses whether to save a goal. Personal-data checks are limited, so keep private information out of questions and shared excerpts.
- The [MCP server](../scripts/mcp.mjs) is a separate read-only stdio tool. An MCP client can launch `node scripts/mcp.mjs` from the repository root. Its `find_mentors` tool accepts a goal and up to 100 caller-supplied profiles with name, title, skills, bio and years. Use consenting profiles. The tool has no campus database connection.

## Evaluation

The integration test creates 1,000 synthetic profiles from a few distinct descriptions. It checks that a specific goal changes the top recommendation, filters remain binding and pagination preserves ordering. This checks correctness for controlled inputs. A campus rollout also needs concurrency tests and feedback from actual participants.

Useful pilot metrics include the share of searches with at least one eligible match, request acceptance rate, time to first answer and the distribution of recommendations across academic branches. Review those measures before tuning weights or changing the retrieval backend.
