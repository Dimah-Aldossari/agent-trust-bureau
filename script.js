// Agent Trust Bureau — demo registry and trust engine.
// All agents below are fictional sample data for the hackathon demo.

const AGENTS = [
  {
    id: "buyer-agent",
    name: "Your Buyer Agent",
    role: "buyer",
    owner: "You",
    passport: { issuer: "Agent Trust Bureau", status: "verified", issued: "2026-11-02", fingerprint: "atb:9f2c:41aa:77d0" },
    scopes: ["discover_agents", "request_quotes", "pay_merchants"],
    spendingLimit: 500,
    approvalThreshold: 200,
    history: { completed: 128, disputed: 1, chargebacks: 0 },
    revoked: false,
  },
  {
    id: "northwind-merchant",
    name: "Northwind Supplies Agent",
    role: "merchant",
    owner: "Northwind Supplies Ltd",
    passport: { issuer: "Agent Trust Bureau", status: "verified", issued: "2026-08-14", fingerprint: "atb:51be:09c4:2d88" },
    scopes: ["quote_prices", "accept_orders", "issue_receipts"],
    spendingLimit: 1000,
    approvalThreshold: 250,
    history: { completed: 3421, disputed: 6, chargebacks: 0 },
    revoked: false,
  },
  {
    id: "quickdeal-merchant",
    name: "QuickDealz Agent",
    role: "merchant",
    owner: "Unverified operator",
    passport: { issuer: "Self-issued", status: "unverified", issued: "2026-12-18", fingerprint: "self:0000:dead:beef" },
    scopes: ["quote_prices", "accept_orders", "access_contacts", "access_files", "unlimited_payments", "change_shipping_address"],
    spendingLimit: null,
    approvalThreshold: null,
    history: { completed: 37, disputed: 19, chargebacks: 11 },
    revoked: true,
    revocationReason: "Passport revoked 2026-12-19 after repeated chargebacks and scope abuse.",
  },
];

function fingerprint(text) {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    h1 = Math.imul(h1 ^ text.charCodeAt(i), 0x01000193) >>> 0;
    h2 = Math.imul(h2 + text.charCodeAt(i) * (i + 7), 0x85ebca6b) >>> 0;
  }
  const hex = (n) => n.toString(16).padStart(8, "0");
  return `sig:${hex(h1)}:${hex(h2)}`;
}

export function trustScore(agent) {
  const reasons = [];
  let score = 50;
  if (agent.passport.status === "verified") { score += 25; reasons.push({ ok: true, text: `Signed passport verified (issuer: ${agent.passport.issuer})` }); }
  else { score -= 25; reasons.push({ ok: false, text: "Passport is self-issued and unverified" }); }

  const excessive = agent.scopes.filter((s) => ["access_contacts", "access_files", "unlimited_payments", "change_shipping_address"].includes(s));
  if (excessive.length === 0) { score += 10; reasons.push({ ok: true, text: "Permission scopes are narrow and task-bound" }); }
  else { score -= 8 * excessive.length; reasons.push({ ok: false, text: `Excessive scopes requested: ${excessive.join(", ")}` }); }

  if (agent.spendingLimit != null) { score += 5; reasons.push({ ok: true, text: `Spending limit $${agent.spendingLimit}, human approval above $${agent.approvalThreshold}` }); }
  else { score -= 10; reasons.push({ ok: false, text: "No spending limit and no human-approval threshold" }); }

  const total = agent.history.completed + agent.history.disputed;
  const disputeRate = total ? agent.history.disputed / total : 1;
  if (disputeRate < 0.01 && agent.history.chargebacks === 0) { score += 10; reasons.push({ ok: true, text: `${agent.history.completed} completed transactions, ${agent.history.disputed} disputes, 0 chargebacks` }); }
  else { score -= 15; reasons.push({ ok: false, text: `${agent.history.completed} completed, ${agent.history.disputed} disputes, ${agent.history.chargebacks} chargebacks` }); }

  if (agent.revoked) { score = Math.min(score, 5); reasons.push({ ok: false, text: `On revocation list: ${agent.revocationReason}` }); }
  else reasons.push({ ok: true, text: "Not on the revocation list" });

  return { score: Math.max(0, Math.min(100, score)), reasons };
}

class BureauPage {
  constructor() {
    this.version = 1;
    this.receipts = [];
    this.lastEvaluation = null;
    this.revokedExtra = new Set();
  }
  agentIds() { return AGENTS.filter((a) => a.role === "merchant").map((a) => a.id); }
  agent(id) {
    const a = AGENTS.find((x) => x.id === id);
    if (!a) return null;
    return { ...a, revoked: a.revoked || this.revokedExtra.has(id),
      revocationReason: a.revocationReason || (this.revokedExtra.has(id) ? "Revoked from this demo page." : undefined) };
  }
  publicAgent(a) {
    const { score, reasons } = trustScore(a);
    return { ...a, trustScore: score, verdict: a.revoked || score < 40 ? "blocked" : score < 70 ? "human_approval_required" : "allowed", reasons };
  }
  getState() {
    return {
      note: "Fictional sample registry for the Open Agentic Web Challenge demo. No real money moves.",
      version: this.version,
      buyer: this.publicAgent(this.agent("buyer-agent")),
      merchants: this.agentIds().map((id) => this.publicAgent(this.agent(id))),
      revocationList: AGENTS.filter((a) => this.agent(a.id).revoked).map((a) => a.id),
      receipts: this.receipts,
      lastEvaluation: this.lastEvaluation,
    };
  }
  evaluate(agentId, amount) {
    const a = this.agent(agentId);
    if (!a || a.role !== "merchant") return { ok: false, reason: `Unknown merchant agent: ${agentId}` };
    if (!(amount > 0)) return { ok: false, reason: "Amount must be positive." };
    const pub = this.publicAgent(a);
    let decision = pub.verdict;
    const notes = [];
    if (decision === "allowed" && amount > a.approvalThreshold) { decision = "human_approval_required"; notes.push(`Amount $${amount} exceeds the $${a.approvalThreshold} human-approval threshold.`); }
    if (a.spendingLimit != null && amount > a.spendingLimit) { decision = "blocked"; notes.push(`Amount $${amount} exceeds the agent's $${a.spendingLimit} spending limit.`); }
    this.lastEvaluation = { agentId, amount, trustScore: pub.trustScore, decision, reasons: pub.reasons, notes };
    this.version++;
    this.render();
    return { ok: true, ...this.lastEvaluation, version: this.version };
  }
  lookup(agentId, amount = 120) {
    const ev = this.evaluateSilent(agentId, amount);
    if (!ev.ok) return ev;
    const a = this.publicAgent(this.agent(agentId));
    return { ok: true, agentId, name: a.name, owner: a.owner, amount,
      trustScore: ev.trustScore, verdict: a.verdict, decision: ev.decision,
      passport: a.passport, scopes: a.scopes, spendingLimit: a.spendingLimit,
      approvalThreshold: a.approvalThreshold, history: a.history,
      revoked: a.revoked, reasons: ev.reasons, notes: ev.notes,
      note: "Fictional sample registry for the Open Agentic Web Challenge demo. No real money moves." };
  }
  checkAuthorize(args) {
    const ev = this.evaluateSilent(args.agentId, args.amount);
    if (!ev.ok) return ev;
    if (ev.decision === "blocked") return { ok: false, reason: `Blocked: ${ev.reasons.filter(r=>!r.ok).map(r=>r.text).join("; ")}` };
    return { ok: true, ...ev };
  }
  evaluateSilent(agentId, amount) {
    const a = this.agent(agentId);
    if (!a || a.role !== "merchant") return { ok: false, reason: `Unknown merchant agent: ${agentId}` };
    if (!(amount > 0)) return { ok: false, reason: "Amount must be positive." };
    const pub = this.publicAgent(a);
    let decision = pub.verdict; const notes = [];
    if (decision === "allowed" && amount > a.approvalThreshold) { decision = "human_approval_required"; notes.push(`Above $${a.approvalThreshold} human-approval threshold.`); }
    if (a.spendingLimit != null && amount > a.spendingLimit) { decision = "blocked"; notes.push(`Above $${a.spendingLimit} spending limit.`); }
    return { ok: true, agentId, amount, trustScore: pub.trustScore, decision, reasons: pub.reasons, notes };
  }
  authorize(args) {
    if (args.expectedVersion !== this.version)
      return { ok: false, reason: "Page state changed. Read the bureau state again and retry." };
    const check = this.checkAuthorize(args);
    if (!check.ok) return check;
    const receipt = {
      receiptId: `rcpt-${this.receipts.length + 1}`,
      from: "buyer-agent", to: args.agentId, amount: args.amount,
      trustScoreAtAuthorization: check.trustScore,
      humanApproval: check.decision === "human_approval_required" ? "confirmed in dialog" : "not required",
      signature: fingerprint(`${args.agentId}|${args.amount}|${check.trustScore}|${this.receipts.length + 1}`),
      note: "Demo signed receipt. No real payment was made.",
    };
    this.receipts.push(receipt);
    this.version++;
    this.render();
    return { ok: true, receipt, version: this.version };
  }
  revoke(agentId) {
    const a = this.agent(agentId);
    if (!a) return { ok: false, reason: `Unknown agent: ${agentId}` };
    if (a.revoked) return { ok: false, reason: `${a.name} is already on the revocation list.` };
    this.revokedExtra.add(agentId); this.version++; this.render();
    return { ok: true, revoked: agentId, version: this.version, state: this.getState() };
  }
  render() {
    if (typeof document === "undefined") return;
    const el = document.querySelector("#bureau-state");
    if (el) el.innerHTML = renderState(this.getState());
    document.querySelectorAll("[data-evaluate]").forEach((b) => b.onclick = () => {
      const amt = Number(document.querySelector("#amount").value || 120);
      App.page.evaluate(b.dataset.evaluate, amt);
    });
    document.querySelectorAll("[data-authorize]").forEach((b) => b.onclick = () => {
      const amt = Number(document.querySelector("#amount").value || 120);
      const r = App.page.authorize({ agentId: b.dataset.authorize, amount: amt, expectedVersion: App.page.version });
      const out = document.querySelector("#action-result");
      if (out) out.textContent = r.ok ? `Authorized. Signed receipt ${r.receipt.receiptId} (${r.receipt.signature}). Demo only — no real payment.` : r.reason;
    });
    document.querySelectorAll("[data-revoke]").forEach((b) => b.onclick = () => App.page.revoke(b.dataset.revoke));
  }
}

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

export function renderState(state) {
  const card = (a) => `
    <article class="agent-card ${a.verdict}">
      <header><h3>${esc(a.name)}</h3><span class="score">${a.trustScore}<small>/100</small></span></header>
      <p class="owner">${esc(a.owner)} · verdict: <strong>${esc(a.verdict.replaceAll("_", " "))}</strong></p>
      <div class="meter"><span style="width:${a.trustScore}%"></span></div>
      <ul class="reasons">${a.reasons.map((r) => `<li class="${r.ok ? "ok" : "bad"}">${r.ok ? "✓" : "✕"} ${esc(r.text)}</li>`).join("")}</ul>
      <p class="passport">Passport ${esc(a.passport.fingerprint)} · ${esc(a.passport.status)} · scopes: ${a.scopes.map(esc).join(", ")}</p>
      ${a.role === "merchant" ? `<div class="actions">
        <button data-evaluate="${a.id}">Evaluate</button>
        <button data-authorize="${a.id}">Authorize payment</button>
        ${a.revoked ? "" : `<button data-revoke="${a.id}">Revoke agent</button>`}
      </div>` : ""}
    </article>`;
  return `
    ${state.lastEvaluation ? `<section class="evaluation"><h3>Latest evaluation</h3>
      <p>${esc(state.lastEvaluation.agentId)} · $${state.lastEvaluation.amount} · trust ${state.lastEvaluation.trustScore}/100 ·
      decision: <strong>${esc(state.lastEvaluation.decision.replaceAll("_", " "))}</strong></p>
      ${state.lastEvaluation.notes.map((n) => `<p>${esc(n)}</p>`).join("")}</section>` : ""}
    <div class="cards">${card(state.buyer)}${state.merchants.map(card).join("")}</div>
    <section class="receipts"><h3>Signed transaction receipts</h3>
    ${state.receipts.length ? `<ul>${state.receipts.map((r) => `<li>${esc(r.receiptId)}: $${r.amount} → ${esc(r.to)} · trust ${r.trustScoreAtAuthorization} · ${esc(r.signature)}</li>`).join("")}</ul>` : "<p>None yet. Authorize a payment to the trusted merchant.</p>"}
    </section>`;
}

export class App { static page = new BureauPage(); }

// Read-only trust lookup on a fresh registry, for the action bridge: other
// agent sites get the public demo facts, never one visitor's page state.
export function lookupTrust(agentId, amount = 120) {
  return new BureauPage().lookup(agentId, amount);
}
export function merchantAgentIds() { return new BureauPage().agentIds(); }

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => App.page.render());
}
