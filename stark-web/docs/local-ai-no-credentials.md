# JARVIS no-credential local AI

JARVIS can answer without hosted-provider credentials by loading a small quantized model in the user's browser.

## Runtime
- Transformers.js is loaded on demand from jsDelivr.
- Model: `onnx-community/SmolLM2-135M-Instruct` with 4-bit quantization and the WASM runtime.
- The model files are cached by the browser where supported. The first run requires an internet connection and a substantial download; subsequent runs may reuse the cache.
- Prompts are processed in the browser. They are not sent to the JARVIS server by this local inference path.

## Device limitations
This is a lightweight fallback, not equivalent to a large hosted model. Generation can be slow on low-memory Android devices, and browser storage may evict model files. The first download can be several hundred megabytes depending on model artifacts. Keep other apps closed if the browser runs out of memory. If loading fails, refresh and retry.

## Zero-cost policy
No API key, paid endpoint, or subscription is required. The app uses the open-source Transformers.js runtime and a publicly hosted open model. The CDN and model hosting are external dependencies and can change availability. Hosted inference remains optional.
