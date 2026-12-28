# Agent Trust Bureau

A credit bureau for AI agents — Deema's entry prototype for Cognizant's
Open Agentic Web Challenge. Before a buyer's agent transacts with a merchant
agent, the bureau verifies its signed passport, permission scopes, spending
limit, human-approval threshold, transaction history and revocation status,
shows a live trust score, and allows, escalates to a human, or blocks.
Authorized demo transactions issue signed receipts. All agents are fictional
sample data; no real money moves.

## Run locally
```shell
node ~/workspace/hackathon/agentic-web-repo/skills/agentify-website/scripts/serve_site.mjs . --port 8091
# open http://127.0.0.1:8091/
```
The page works without a key. For the assistant chat, add your own LLM key
(Otari/OpenRouter/etc.) in "AI model settings" — BYOK, the site pays nothing.
On localhost the runtime saves the key in a cookie other local sites can read,
so use a low-limit key and delete the saved setup afterwards.

## Rebuild / verify
```shell
node ~/workspace/hackathon/agentic-web-repo/skills/agentify-website/scripts/build_network.mjs agent_trust_bureau.hocon --manifest agent-manifest.json
node ~/workspace/hackathon/agentic-web-repo/skills/agentify-website/scripts/build_network.mjs agent_trust_bureau.hocon --manifest agent-manifest.json --check
node --test "tests/*.test.mjs"
```
Never hand-edit generated files (`*.network.json`, `agent-mcp.json`,
`.well-known/*`, `bridge/action-bridge.html`, `bridge/agent-manifest.json`,
`runtime/`); change the `.hocon`/manifest and rebuild.

## Layout
- `index.html`, `styles.css`, `script.js` — page, demo registry, trust engine
- `site-actions.js` — website_* tools: get_bureau_state (read),
  lookup_agent_trust (read), evaluate_agent (write),
  authorize_transaction (irreversible, confirm dialog), revoke_agent (write)
- `agent_trust_bureau.hocon` → `agent_trust_bureau.network.json` — public agent network
- `agent-manifest.json`, `links.json`, `agent-mcp.json`, `.well-known/` — discovery
- `site.js` + `runtime/` — browser runtime mount (BYOK chat + settings)
- `bridge/` — action bridge for other agent sites. `bridge/bridge-actions.js`
  shares one read-only action, `lookup_agent_trust` (`callerOrigins: ["*"]`,
  since it returns only the public demo registry facts the page shows), so a
  partner site's assistant can check an agent's trust score/decision before
  transacting. Writes are never shared; a partner that wants to authorize or
  revoke is sent to this site's own page.

Network URL once hosted: `<site-folder-url>/agent_trust_bureau`.
Static hosting must serve the public JSON files with
`Access-Control-Allow-Origin: *` so other agent sites can call this network.
