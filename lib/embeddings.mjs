import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  BertTokenizer,
  BertModel,
  mean_pooling,
} from "@huggingface/transformers";

async function load() {
  const dir = path.resolve("node_modules/@xcidos/genesis-memory-model");
  const tokenizer = new BertTokenizer(
    JSON.parse(await readFile(path.join(dir, "tokenizer.json"), "utf8")),
    {
      model_max_length: 256,
      pad_token: "[PAD]",
      unk_token: "[UNK]",
      cls_token: "[CLS]",
      sep_token: "[SEP]",
      mask_token: "[MASK]",
    },
  );
  const model = await BertModel.from_pretrained(dir, {
    config: { model_type: "bert" },
    dtype: "fp32",
    local_files_only: true,
    session_options: { intraOpNumThreads: 2, interOpNumThreads: 1 },
  });
  return async (texts) => {
    const inputs = tokenizer(texts, {
      padding: true,
      truncation: true,
      max_length: 128,
    });
    const { last_hidden_state } = await model(inputs);
    return mean_pooling(last_hidden_state, inputs.attention_mask)
      .normalize(2, -1)
      .tolist();
  };
}
let encoder;
export async function embed(texts) {
  encoder ??= load();
  return (await encoder)(texts);
}
