import { useState } from "react";
import { formatShortDate } from "../domain/workModel.js";

export function TriageSummary({
  metrics,
  today,
  statusFilter,
  clientFilter,
  ownerFilter,
  onToggleStatus,
  onToggleClient,
  onToggleOwner,
}) {
  const [mobileLensesOpen, setMobileLensesOpen] = useState(false);
  const { summary, clientHealth, teamLoad } = metrics;

  const donePct = summary.total > 0 ? Math.round((summary.done / summary.total) * 100) : 0;
  const topOwners = teamLoad.slice(0, 2);

  return (
    <section aria-label="10 am triage overview">
      <div className="kpi-grid">
        <button
          type="button"
          className={`kpi-card ${summary.needsAttention > 0 ? "is-danger" : ""} ${
            statusFilter === "needs_action" ? "is-selected" : ""
          }`}
          onClick={() => onToggleStatus("needs_action")}
        >
          <div className="kpi-head">
            <span className="kpi-label">Needs action now</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{summary.needsAttention}</span>
            <span className="kpi-unit">{summary.needsAttention === 1 ? "job" : "jobs"}</span>
          </div>
          <p className="kpi-sub">
            {summary.total === 0
              ? "No work items in tracker"
              : summary.needsAttention === 0
              ? "No overdue or blocked jobs"
              : `${summary.overdue} overdue · ${summary.blocked} blocked`}
          </p>
        </button>

        <button
          type="button"
          className={`kpi-card ${summary.dueToday > 0 ? "is-warn" : ""} ${
            statusFilter === "due_today" ? "is-selected" : ""
          }`}
          onClick={() => onToggleStatus("due_today")}
        >
          <div className="kpi-head">
            <span className="kpi-label">Due today · {formatShortDate(today)}</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{summary.dueToday}</span>
            <span className="kpi-unit">active</span>
          </div>
          <p className="kpi-sub">
            {summary.dueToday === 0
              ? "Nothing scheduled before EOD"
              : "Target deliverables due by EOD"}
          </p>
        </button>

        <button
          type="button"
          className={`kpi-card ${statusFilter === "client_review" ? "is-selected" : ""}`}
          onClick={() => onToggleStatus("client_review")}
        >
          <div className="kpi-head">
            <span className="kpi-label">Waiting on client</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{summary.clientReview}</span>
            <span className="kpi-unit">in review</span>
          </div>
          <p className="kpi-sub">
            {summary.clientReviewOverdue > 0
              ? `${summary.clientReviewOverdue} past due — follow up with client`
              : "All client reviews within schedule"}
          </p>
        </button>

        <button
          type="button"
          className={`kpi-card ${statusFilter === "active" ? "is-selected" : ""}`}
          onClick={() => onToggleStatus("active")}
        >
          <div className="kpi-head">
            <span className="kpi-label">Studio pipeline</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{summary.active}</span>
            <span className="kpi-unit">active · {summary.done} done</span>
          </div>
          <div className="kpi-bar" aria-hidden="true">
            <div className="kpi-bar-fill" style={{ width: `${donePct}%` }} />
          </div>
          <p className="kpi-sub">
            {topOwners.length > 0 && summary.active > 0
              ? `Heaviest load: ${topOwners.map((o) => `${o.initials} (${o.active})`).join(", ")}`
              : "0 active items in queue"}
          </p>
        </button>
      </div>

      {summary.total > 0 && (
        <div className="lenses-wrap" style={{ marginTop: "var(--space-4)" }}>
          <div className="lenses-mobile-bar">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setMobileLensesOpen((v) => !v)}
              aria-expanded={mobileLensesOpen}
            >
              {mobileLensesOpen ? "Hide Client & Team health" : "Show Client & Team health"}
            </button>
            <span className="lens-hint">Tap any client or person to filter</span>
          </div>

          <div className={`lenses-grid ${mobileLensesOpen ? "" : "is-collapsed-mobile"}`}>
            {/* Client Health Lens */}
            <div className="lens-card">
              <div className="lens-header">
                <h2 className="lens-title">Client risk & delivery</h2>
                <span className="lens-hint">Sorted by late + blocked</span>
              </div>
              <div className="lens-list">
                {clientHealth.map((client) => {
                  const total = Math.max(1, client.active);
                  const latePct = (client.overdue / total) * 100;
                  const blockedOnlyPct =
                    (Math.max(0, client.blocked) / total) * 100;
                  const activeRestPct = Math.max(0, 100 - latePct - blockedOnlyPct);

                  return (
                    <button
                      key={client.name}
                      type="button"
                      className={`lens-row ${clientFilter === client.name ? "is-selected" : ""}`}
                      onClick={() => onToggleClient(client.name)}
                    >
                      <div className="lens-name-wrap">
                        <div style={{ minWidth: 0 }}>
                          <div className="lens-primary">{client.name}</div>
                          <div className="lens-secondary">
                            {client.active} active · {client.clientReview} in review
                          </div>
                        </div>
                      </div>

                      <div className="meter-track" aria-hidden="true">
                        {latePct > 0 && (
                          <div className="meter-seg is-danger" style={{ width: `${latePct}%` }} />
                        )}
                        {blockedOnlyPct > 0 && (
                          <div
                            className="meter-seg is-blocked"
                            style={{ width: `${blockedOnlyPct}%` }}
                          />
                        )}
                        {activeRestPct > 0 && (
                          <div
                            className="meter-seg is-active"
                            style={{ width: `${activeRestPct}%` }}
                          />
                        )}
                      </div>

                      <div className="lens-stats">
                        {client.overdue > 0 && (
                          <span className="stat-pill is-danger">{client.overdue} late</span>
                        )}
                        {client.blocked > 0 && (
                          <span className="stat-pill is-blocked">{client.blocked} blocked</span>
                        )}
                        {client.overdue === 0 && client.blocked === 0 && (
                          <span className="stat-pill is-ok">On track</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Team Workload Lens */}
            <div className="lens-card">
              <div className="lens-header">
                <h2 className="lens-title">Team workload & bottlenecks</h2>
                <span className="lens-hint">Active assignments per person</span>
              </div>
              <div className="lens-list">
                {teamLoad.map((person) => {
                  const lateShare =
                    person.active > 0 ? Math.min(100, (person.overdue / person.active) * 100) : 0;
                  const restShare = Math.max(0, 100 - lateShare);

                  return (
                    <button
                      key={person.initials}
                      type="button"
                      className={`lens-row ${ownerFilter === person.initials ? "is-selected" : ""}`}
                      onClick={() => onToggleOwner(person.initials)}
                    >
                      <div className="lens-name-wrap">
                        <span className="avatar-chip">{person.initials}</span>
                        <div style={{ minWidth: 0 }}>
                          <div className="lens-primary">{person.name}</div>
                          <div className="lens-secondary">
                            {person.role} · {person.active} active
                          </div>
                        </div>
                      </div>

                      <div className="meter-track" aria-hidden="true">
                        <div
                          style={{
                            width: `${person.loadPct}%`,
                            display: "flex",
                            height: "100%",
                          }}
                        >
                          {lateShare > 0 && (
                            <div className="meter-seg is-danger" style={{ width: `${lateShare}%` }} />
                          )}
                          {restShare > 0 && (
                            <div className="meter-seg is-active" style={{ width: `${restShare}%` }} />
                          )}
                        </div>
                      </div>

                      <div className="lens-stats">
                        {person.overdue > 0 && (
                          <span className="stat-pill is-danger">{person.overdue} late</span>
                        )}
                        {person.blocked > 0 && (
                          <span className="stat-pill is-blocked">{person.blocked} blk</span>
                        )}
                        {person.isOverloaded && (
                          <span className="stat-pill is-warn">Heavy</span>
                        )}
                        {person.overdue === 0 && person.blocked === 0 && !person.isOverloaded && (
                          <span className="stat-pill is-neutral">{person.active}</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
