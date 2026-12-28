// The actions this site shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's
// assistant calls this network, the bridge loads it in a hidden frame on this
// site's origin, which has no page. Only the names in the manifest's
// "actions.agentTools" reach a partner's agents.
//
// Shared here: one read-only trust lookup. It runs the bureau's own trust
// engine on a fresh registry and returns only the public demo facts the page
// itself shows (fictional sample agents, scores, verdicts, reasons) — nothing
// from one visitor's page, such as receipts or page-local revocations.
import { lookupTrust, merchantAgentIds } from "../script.js";

class BridgeActions {
  /**
   * Every site on the web: the lookup returns only what the public page
   * already shows, so any agent site may ask before transacting.
   */
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register(BridgeActions.lookupTrustAction());
  }

  static lookupTrustAction() {
    return {
      // Same name and input as the page's own action, so the network's
      // instructions fit both.
      name: "lookup_agent_trust",
      description: "Look up a merchant agent's trust score and decision (allowed, human_approval_required, or blocked) for a transaction amount, with passport, scopes, limits, history, revocation status and reasons. Read-only; changes nothing. Call website_get_bureau_state first for agent ids.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object", additionalProperties: false, required: ["agentId"],
        properties: {
          agentId: { type: "string", enum: merchantAgentIds(), description: "Merchant agent id from website_get_bureau_state." },
          amount: { type: "number", minimum: 0.01, description: "Transaction amount in USD. Defaults to 120." },
        },
      },
      execute: (args) => lookupTrust(args.agentId, args.amount ?? 120),
    };
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
