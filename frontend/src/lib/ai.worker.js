/** Neural networks run here, on the student's own device. Nothing they type or photograph is sent anywhere. */
import { env, pipeline } from "@huggingface/transformers";

env.allowLocalModels = false;
const jobs = { text: ["feature-extraction", "Xenova/all-MiniLM-L6-v2"], photo: ["image-classification", "onnx-community/mobilenetv4_conv_small.e2400_r224_in1k"] };
const ready = {};
const load = (kind) => (ready[kind] ??= pipeline(...jobs[kind], {
  dtype: kind === "text" ? "q8" : "fp32", device: "wasm",
  progress_callback: (p) => p.status === "progress" && p.total > 1e6 && postMessage({ progress: p.loaded / p.total, kind }),
}).catch((e) => { delete ready[kind]; throw e; }));

onmessage = async ({ data: { id, kind, input } }) => {
  try {
    const model = await load(kind);
    if (kind === "text") {
      const out = [];
      for (let i = 0; i < input.length; i += 32) out.push(...(await model(input.slice(i, i + 32), { pooling: "mean", normalize: true })).tolist());
      postMessage({ id, result: out });
    } else postMessage({ id, result: await model(input, { top_k: 5 }) });
  } catch (e) {
    postMessage({ id, error: String(e?.message ?? e) });
  }
};
