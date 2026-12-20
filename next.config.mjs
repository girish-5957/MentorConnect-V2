const config = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  devIndicators: false,
  serverExternalPackages: [
    "@huggingface/transformers",
    "onnxruntime-node",
    "@langchain/langgraph",
    "@langchain/core",
  ],
  outputFileTracingIncludes: {
    "/api/guide": ["./node_modules/@xcidos/genesis-memory-model/**/*"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};
export default config;
