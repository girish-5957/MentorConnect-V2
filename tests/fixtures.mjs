// Fictional examples. Never inserted into the college database.
const directory = [
  [
    "Rohan Sharma",
    "Software Engineer",
    "Google",
    0,
    5,
    "System Design, DSA, React",
    "I build distributed search services. Bring a backend design, a coding interview problem or a frontend prototype and we’ll work through it together.",
    4.9,
    48,
  ],
  [
    "Priya Nair",
    "Product Designer",
    "Figma",
    1,
    4,
    "UI/UX, Figma, Portfolio",
    "I help students turn research into usable products, run design critiques and prepare a standout portfolio for their first design internship.",
    4.9,
    36,
  ],
  [
    "Aditya Verma",
    "Data Scientist",
    "Microsoft",
    2,
    6,
    "Machine Learning, Python, AI",
    "I work on language models and recommendations. Let’s turn your first data science notebook into a working AI project for a hackathon.",
    4.8,
    32,
  ],
  [
    "Ananya Patel",
    "Product Manager",
    "Amazon",
    3,
    6,
    "Product Strategy, Hackathons, UX",
    "Former campus hackathon lead. I coach teams on problem selection, MVP scope, pitches, teamwork and product case interviews.",
    4.9,
    54,
  ],
  [
    "Sneha Rao",
    "ML Engineer",
    "Google",
    5,
    3,
    "NLP, RAG, Python",
    "I build retrieval and evaluation systems. Ask me about embeddings, transformers, open source or getting started in research.",
    4.8,
    22,
  ],
  [
    "Vikram Das",
    "Cloud Architect",
    "Amazon",
    6,
    7,
    "Cloud, DevOps, AWS",
    "Bring a deployment problem. I run cloud infrastructure and can help with architecture, containers and security.",
    5,
    28,
  ],
  [
    "Karthik Iyer",
    "Frontend Engineer",
    "Microsoft",
    7,
    4,
    "TypeScript, React, Web",
    "I design accessible web apps. I offer project reviews, mock interviews and help preparing for frontend roles.",
    4.9,
    19,
  ],
  [
    "Isha Singh",
    "Business Analyst",
    "Figma",
    8,
    3,
    "SQL, Analytics, Career",
    "I help students choose a career path, polish resumes, practice behavioral interviews and tell stories with data.",
    4.8,
    16,
  ],
];
export const examples = directory.map(
  ([name, title, company, pic, years, tags, bio, rating, count], i) => ({
    id: "mentor" + i,
    role: "mentor",
    verified: true,
    onboarded: true,
    accepting: true,
    types: ["Mock interview"],
    modes: ["Chat"],
    interests: [],
    desiredSkills: [],
    name,
    title,
    company,
    pic,
    years,
    skills: tags.split(", "),
    bio,
    rating,
    count,
  }),
);
export function sample(now = Date.now()) {
  const me = {
    id: "student",
    onboarded: true,
    types: ["Mock interview"],
    modes: ["Chat"],
    interests: [],
    desiredSkills: [],
    role: "student",
    name: "Arjun Mehta",
    title: "Computer Science",
    pic: 4,
    skills: ["System Design", "DSA", "UI/UX", "Machine Learning"],
    bio: "Preparing for placements and building my first web app.",
    saved: [],
    goals: [],
    seen: 0,
  };
  const sessions = [
    [
      "System Design Fundamentals",
      0,
      1,
      16,
      "Let’s start with a URL shortener. Bring a diagram if you have one!",
    ],
    [
      "Portfolio Review",
      1,
      3,
      11,
      "Could you share your latest case study before we meet?",
    ],
    [
      "Getting started with NLP",
      4,
      6,
      14,
      "We can go through vector search together.",
    ],
  ].map(([title, n, days, hour, body], i) => {
    const date = new Date(now);
    date.setDate(date.getDate() + days);
    date.setHours(hour, 0, 0, 0);
    return {
      id: "session" + i,
      title,
      student: me.id,
      mentor: examples[n].id,
      studentName: me.name,
      mentorName: examples[n].name,
      when: +date,
      status: "accepted",
      updated: now - (i + 1) * 3600000,
      messages: [{ from: examples[n].id, body, at: now - (i + 1) * 3600000 }],
      read: i === 2 ? { student: now } : {},
    };
  });
  const rows = [
    [
      "questions",
      6,
      "How do I prepare for Google’s technical interviews?",
      "What should I focus on in the six weeks before campus placements?",
      24,
      [
        "Start with arrays and graphs, then do timed mock interviews. Explain your complexity out loud.",
        "Track the problems you couldn’t solve and retry them after three days.",
      ],
    ],
    [
      "questions",
      3,
      "Best tech stack for a college hackathon?",
      "We have 36 hours and four people. How can we avoid wasting time on integration?",
      18,
      [
        "Choose tools your team already knows. Define a small API contract during the first hour and ship one complete flow before adding features.",
      ],
    ],
    [
      "questions",
      1,
      "How do I get my first design internship?",
      "Should I spend more time on individual screens or full case studies?",
      12,
      [
        "Show one case study from user research through iteration. Explain a decision that changed after usability testing.",
      ],
    ],
    [
      "interviews",
      0,
      "Software Engineer · Google",
      "Round 1: Find the longest substring with distinct characters. Explain the sliding window invariant.\n\nRound 2: Design a URL shortener. Consider collisions, expiry and popular links.\n\nMy tip: Ask clarifying questions and test an edge case before you code.",
      32,
      [],
    ],
    [
      "interviews",
      2,
      "Data Scientist · Microsoft",
      "SQL screen: Rank products by sales within each country.\n\nML round: Why would accuracy be misleading on a fraud dataset? Discuss precision, recall and how to pick a threshold.",
      21,
      [],
    ],
    [
      "interviews",
      1,
      "Product Designer · Figma",
      "Portfolio deep dive followed by a whiteboard prompt: Help a new student find a study group. Start with constraints and explain how you would measure success.",
      14,
      [],
    ],
    [
      "hackathons",
      3,
      "Campus AI Sprint",
      "Build a tool that improves life on campus. Looking for a frontend developer and an ML teammate. I can mentor the product pitch and demo.",
      13,
      ["I can help with the retrieval pipeline."],
    ],
    [
      "hackathons",
      6,
      "Open Source Weekend",
      "Prototype an accessible campus map. Bring your own team or join ours for a two-day build. Looking for designers and React developers.",
      10,
      [],
    ],
  ];
  const posts = rows.map(([kind, n, title, body, base, replies], i) => ({
    id: "post" + i,
    kind,
    title,
    body,
    base,
    author: examples[n].id,
    name: examples[n].name,
    pic: examples[n].pic,
    created: now - (i + 1) * 7200000,
    updated: now - (i + 1) * 7200000,
    votes: [],
    members: [],
    replies: replies.map((body, j) => ({
      body,
      name: examples[j].name,
      author: examples[j].id,
      at: now - 3600000,
    })),
  }));
  return { me, mentors: examples, sessions, posts };
}
export function applyLocal(state, op) {
  const { bucket, fields, record, insert } = op;
  return {
    ...state,
    [bucket]:
      bucket === "me"
        ? { ...state.me, ...fields }
        : insert
          ? [fields, ...state[bucket]]
          : state[bucket].map((item) =>
              item.id === record.id ? { ...item, ...fields } : item,
            ),
  };
}
