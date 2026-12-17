import { useEffect } from "react";
import { STATUS_META, formatLongDate } from "../domain/workModel.js";
import { AlertIcon, CloseIcon } from "./Icons.jsx";
import { PriorityBadge, StatusPill } from "./StatusPill.jsx";

const STATUS_KEYS = ["todo", "in_progress", "client_review", "blocked", "done"];

export function JobDetailDrawer({
  item,
  teamLoad,
  onClose,
  onUpdateStatus,
  onFilterClient,
  onFilterOwner,
}) {
  useEffect(() => {
    if (!item) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, onClose]);

  if (!item) return null;

  const ownerStatsMap = new Map(teamLoad.map((o) => [o.initials, o]));

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-job-title"
      onClick={onClose}
    >
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <div className="work-id">{item.id}</div>
            <h2 id="drawer-job-title" className="drawer-title">
              {item.title}
            </h2>
          </div>
          <button
            type="button"
            className="drawer-close"
            onClick={onClose}
            aria-label="Close job details"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="drawer-badges">
          <StatusPill status={item.status} />
          <PriorityBadge priority={item.priority} showNormal />
          <span
            className={`due-relative ${
              item.isOverdue && !item.isDone ? "is-overdue" : item.isDueToday ? "is-today" : ""
            }`}
          >
            {item.dueRelativeLabel}
          </span>
        </div>

        {item.isBlocked && (
          <div className="drawer-blocker-box">
            <span className="drawer-blocker-label">
              <AlertIcon size={12} /> Blocked item
            </span>
            {item.blocker || "Waiting on external approval or upstream asset before work can continue."}
          </div>
        )}

        <div className="detail-grid">
          <div className="detail-cell">
            <div className="detail-key">Client</div>
            <div className="detail-val">{item.client}</div>
          </div>
          <div className="detail-cell">
            <div className="detail-key">Brand</div>
            <div className="detail-val">{item.brand}</div>
          </div>
          <div className="detail-cell">
            <div className="detail-key">Production stage</div>
            <div className="detail-val">{item.stage}</div>
          </div>
          <div className="detail-cell">
            <div className="detail-key">Deliverable type</div>
            <div className="detail-val">{item.type}</div>
          </div>
          <div className="detail-cell">
            <div className="detail-key">Due date</div>
            <div className="detail-val">{formatLongDate(item.due)}</div>
          </div>
          <div className="detail-cell">
            <div className="detail-key">Priority</div>
            <div className="detail-val" style={{ textTransform: "capitalize" }}>
              {item.priority}
            </div>
          </div>
        </div>

        <div>
          <h3 className="drawer-section-title">Assigned owners</h3>
          <div className="owner-detail-list">
            {item.ownerDetails.map((owner) => {
              const stats = ownerStatsMap.get(owner.initials);
              return (
                <div key={owner.initials} className="owner-detail-card">
                  <div className="owner-detail-info">
                    <span className="avatar-chip">{owner.initials}</span>
                    <div>
                      <div className="owner-detail-name">{owner.name}</div>
                      <div className="owner-detail-role">
                        {owner.role}
                        {stats ? ` · ${stats.active} active (${stats.overdue} late)` : ""}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      onFilterOwner(owner.initials);
                      onClose();
                    }}
                  >
                    Filter
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <h3 className="drawer-section-title">Quick standup status update (session)</h3>
          <div className="status-switch-grid">
            {STATUS_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                className={`status-option-btn ${item.status === key ? "is-active" : ""}`}
                onClick={() => onUpdateStatus(item.id, key)}
              >
                {STATUS_META[key].label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginTop: "auto", display: "flex", gap: "var(--space-2)" }}>
          <button
            type="button"
            className="btn-secondary"
            style={{ flex: 1 }}
            onClick={() => {
              onFilterClient(item.client);
              onClose();
            }}
          >
            View all {item.client} jobs
          </button>
        </div>
      </div>
    </div>
  );
}
