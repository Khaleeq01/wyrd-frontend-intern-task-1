import { PRODUCTION_STAGES, formatShortDate } from "../domain/workModel.js";
import { CloseIcon } from "./Icons.jsx";

export function Sidebar({
  isOpen,
  onClose,
  stageFilter,
  clientFilter,
  onSelectStage,
  onSelectClient,
  stageCounts,
  clientHealth,
  today,
}) {
  const handleStage = (stage) => {
    onSelectStage(stage);
    onClose();
  };

  const handleClient = (clientName) => {
    onSelectClient(clientName === clientFilter ? "all" : clientName);
    onClose();
  };

  return (
    <>
      <div
        className={`sidebar-backdrop ${isOpen ? "is-open" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${isOpen ? "is-open" : ""}`} aria-label="Workspace navigation">
        <div className="sidebar-top">
          <div className="brand-mark">
            <span className="brand-name">Workspace</span>
            <span className="brand-tag">Studio</span>
          </div>
          <button
            type="button"
            className="sidebar-close"
            onClick={onClose}
            aria-label="Close navigation"
          >
            <CloseIcon />
          </button>
        </div>

        <nav className="nav-section" aria-label="Production stages">
          <p className="nav-heading">Production</p>
          <button
            type="button"
            className={`nav-item ${stageFilter === "all" && clientFilter === "all" ? "is-active" : ""}`}
            onClick={() => {
              onSelectStage("all");
              onSelectClient("all");
              onClose();
            }}
          >
            <span className="nav-item-label">All work</span>
            <span className="nav-count">{stageCounts.all.active}</span>
          </button>

          {PRODUCTION_STAGES.map((stage) => (
            <button
              key={stage}
              type="button"
              className={`nav-item ${stageFilter === stage ? "is-active" : ""}`}
              onClick={() => handleStage(stage === stageFilter ? "all" : stage)}
            >
              <span className="nav-item-label">{stage}</span>
              <span className="nav-count">{stageCounts[stage]?.active ?? 0}</span>
            </button>
          ))}
        </nav>

        <nav className="nav-section" aria-label="Clients">
          <p className="nav-heading">Clients</p>
          {clientHealth.map((client) => {
            const dotClass =
              client.healthStatus === "at_risk"
                ? "is-danger"
                : client.healthStatus === "watch"
                ? "is-warn"
                : "is-ok";
            return (
              <button
                key={client.name}
                type="button"
                className={`nav-item ${clientFilter === client.name ? "is-active" : ""}`}
                onClick={() => handleClient(client.name)}
                title={`${client.active} active · ${client.overdue} late · ${client.blocked} blocked`}
              >
                <span className="nav-item-label">
                  <span className={`nav-risk-dot ${dotClass}`} aria-hidden="true" />
                  <span>{client.name}</span>
                </span>
                <span className="nav-count">{client.active}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-foot">
          <div>Studio date: {formatShortDate(today)}</div>
          <div>Counts show active jobs (excluding done).</div>
        </div>
      </aside>
    </>
  );
}
