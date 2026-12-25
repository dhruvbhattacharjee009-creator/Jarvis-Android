# Free open-model setup (₹0)

JARVIS supports Cloudflare Workers AI as its default no-subscription inference provider. The default model is `@cf/google/gemma-4-26b-a4b-it`; Cloudflare's OpenAI-compatible Chat Completions endpoint is used, so the existing streaming chat and sequential Lily/JARVIS collaboration can share one provider adapter.

## Free allowance and limitations

Cloudflare Workers AI currently includes 10,000 Neurons per day on its Workers Free plan. The allowance resets daily at 00:00 UTC. Requests stop when the free daily allocation is exhausted; do not upgrade to a paid plan for this project. Capacity and model availability can vary. Some models require a paid plan, so keep the default model on the documented free-access list and check the Cloudflare model catalogue before changing it.

## One-time account setup

1. Create or sign in to a Cloudflare account and enable Workers AI on the Free plan.
2. In the Cloudflare dashboard, copy the account ID.
3. Create an API token with permission to run Workers AI for that account. Treat it as a password.
4. In Vercel → Project → Settings → Environment Variables, add:
   - `CLOUDFLARE_ACCOUNT_ID` = your account ID
   - `CLOUDFLARE_API_TOKEN` = your secret token
   - Optional: `CLOUDFLARE_AI_MODEL` = `@cf/google/gemma-4-26b-a4b-it`
5. Apply to Preview and Production only if you want both environments enabled, then redeploy.

Never put the token in browser code, GitHub, chat messages, or a public repository. Do not enable billing or add a payment method for this project.

## Health check

Open `/api/health` after redeploy. All four model profiles should report configured and provider `cloudflare-workers-ai`. If not, check the two required Vercel variables and redeploy.

## Routing

All four profiles use the default open model unless profile-specific model variables are supplied. Existing OpenAI-compatible provider variables still take precedence if configured. No key is exposed to the browser.

## Model and voice distinction

The language model controls reasoning and text. Lily's female voice and JARVIS's distinct voice are browser/device speech-synthesis voices; model selection does not install or guarantee a particular voice. Wake-word detection still depends on browser microphone permissions and foreground support.
