import { App } from "./script.js";

class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "get_bureau_state",
      description: "Read the Agent Trust Bureau demo registry: buyer agent, merchant agents with trust scores, verdicts, reasons, revocation list, receipts and page version. Call before answering about any agent, and again in each turn that needs it.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getState(),
    });
    actions.register({
      name: "lookup_agent_trust",
      description: "Look up a merchant agent's trust score and decision (allowed, human_approval_required, or blocked) for a transaction amount, with passport, scopes, limits, history, revocation status and reasons. Read-only; changes nothing. Call website_get_bureau_state first for agent ids.",
      effect: "read",
      inputSchema: {
        type: "object", additionalProperties: false, required: ["agentId"],
        properties: {
          agentId: { type: "string", enum: App.page.agentIds(), description: "Merchant agent id from website_get_bureau_state." },
          amount: { type: "number", minimum: 0.01, description: "Transaction amount in USD. Defaults to 120." },
        },
      },
      execute: (args) => App.page.lookup(args.agentId, args.amount ?? 120),
    });
    actions.register({
      name: "evaluate_agent",
      description: "Evaluate a merchant agent for a transaction amount: checks signed passport, permission scopes, spending limit, human-approval threshold, history and revocation list, and shows the result on the page. Returns trust score, decision (allowed, human_approval_required, or blocked) and reasons. Call website_get_bureau_state first for agent ids.",
      effect: "write",
      inputSchema: {
        type: "object", additionalProperties: false, required: ["agentId", "amount"],
        properties: {
          agentId: { type: "string", enum: App.page.agentIds(), description: "Merchant agent id from website_get_bureau_state." },
          amount: { type: "number", minimum: 0.01, description: "Transaction amount in USD." },
        },
      },
      execute: (args) => App.page.evaluate(args.agentId, args.amount),
    });
    actions.register({
      name: "authorize_transaction",
      description: "Authorize a demo transaction to a merchant agent and issue a signed receipt. No real payment is made. Blocked agents are refused. In the turn you call it, first call website_get_bureau_state for the current version. The browser asks the visitor to confirm.",
      effect: "irreversible",
      inputSchema: {
        type: "object", additionalProperties: false, required: ["agentId", "amount", "expectedVersion"],
        properties: {
          agentId: { type: "string", enum: App.page.agentIds(), description: "Merchant agent id from website_get_bureau_state." },
          amount: { type: "number", minimum: 0.01, description: "Transaction amount in USD." },
          expectedVersion: { type: "integer", minimum: 0, description: "Latest page version from website_get_bureau_state this turn." },
        },
      },
      execute: (args) => App.page.authorize(args),
    });
    actions.register({
      name: "revoke_agent",
      description: "Add a merchant agent to the revocation list on this demo page, so later evaluations block it. Call only when the visitor asks to revoke an agent.",
      effect: "write",
      inputSchema: {
        type: "object", additionalProperties: false, required: ["agentId"],
        properties: { agentId: { type: "string", enum: App.page.agentIds(), description: "Merchant agent id from website_get_bureau_state." } },
      },
      execute: (args) => App.page.revoke(args.agentId),
    });
  }
}
export const registerActions = SiteActions.registerActions;
