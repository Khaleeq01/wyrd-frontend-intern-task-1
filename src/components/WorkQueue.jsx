import { useEffect, useState } from "react";
import { AlertIcon, ChevronIcon } from "./Icons.jsx";
import { PriorityBadge, StatusPill } from "./StatusPill.jsx";

const PAGE_STEP = 15;

function WorkRow({ item, onSelectItem, onSelectOwner }) {
  const rowClasses = [
    "work-row",
    item.isOverdue ? "is-overdue" : "",
    item.isBlocked ? "is-blocked" : "",
    item.isDueToday ? "is-today" : "",
    item.isDone ? "is-done" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const dueToneClass = item.isDone
    ? ""
    : item.isOverdue
    ? "is-overdue"
    : item.isDueToday
    ? "is-today"
    : "";

  const handleKeyDown = (e) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelectItem(item);
    }
  };

  return (
    <div
      className={rowClasses}
      role="button"
      tabIndex={0}
      onClick={() => onSelectItem(item)}
      onKeyDown={handleKeyDown}
      aria-label={`${item.id} ${item.title}, ${item.client}, ${item.dueRelativeLabel}`}
    >
      <div className="work-main">
        <div className="work-title-line">
          <span className="work-title">{item.title}</span>
          <PriorityBadge priority={item.priority} />
        </div>

        <div className="work-meta-line">
          <span className="work-id">{item.id}</span>
          <span className="work-dot" aria-hidden="true">·</span>
          <span className="work-client">{item.client}</span>
          {item.brand && item.brand !== item.client && (
            <>
              <span className="work-dot" aria-hidden="true">·</span>
              <span>{item.brand}</span>
            </>
          )}
          <span className="work-dot" aria-hidden="true">·</span>
          <span>{item.type}</span>
        </div>

        {item.isBlocked && item.blocker && (
          <div className="work-blocker-note">
            <AlertIcon size={12} />
            <span>{item.blocker}</span>
          </div>
        )}
      </div>

      <div className="work-status-cell">
        <StatusPill status={item.status} />
      </div>

      <div className="work-owners">
        {item.ownerDetails.map((owner) => (
          <button
            key={owner.initials}
            type="button"
            className="owner-pill-btn"
            title={`${owner.name} · ${owner.role} (click to filter)`}
            onClick={(e) => {
              e.stopPropagation();
              onSelectOwner(owner.initials);
            }}
            aria-label={`Filter by ${owner.name}`}
          >
            {owner.initials}
          </button>
        ))}
      </div>

      <div className="work-due">
        <span className={`due-relative ${dueToneClass}`}>{item.dueRelativeLabel}</span>
        <span className="due-exact">{item.dueFormatted}</span>
      </div>
    </div>
  );
}

export function WorkQueue({
  groups,
  totalRawItems,
  totalFiltered,
  hasActiveFilters,
  isOverloaded,
  onSelectItem,
  onSelectOwner,
  onResetFilters,
  onSwitchDatasetMode,
}) {
  const [openMap, setOpenMap] = useState({});
  const [limitMap, setLimitMap] = useState({});

  // Reset per-group pagination caps when filters or dataset size shift significantly
  useEffect(() => {
    setLimitMap({});
    setOpenMap({});
  }, [hasActiveFilters, isOverloaded, groups.length]);

  if (totalRawItems === 0) {
    return (
      <section className="state-card" aria-label="Empty workspace">
        <h2 className="state-title">All quiet — no work items in tracker</h2>
        <p className="state-desc">
          The workspace currently has zero scheduled jobs. Switch back to the live studio
          dataset or load the 5x stress test to inspect active triage.
        </p>
        <div className="state-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={() => onSwitchDatasetMode("normal")}
          >
            Load Normal data (50)
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onSwitchDatasetMode("overloaded")}
          >
            Preview Overloaded (250)
          </button>
        </div>
      </section>
    );
  }

  if (totalFiltered === 0) {
    return (
      <section className="state-card" aria-label="No matching jobs">
        <h2 className="state-title">No jobs match the current filters</h2>
        <p className="state-desc">
          Try clearing one or more filters (search, client, owner, stage, or status) to bring
          matching studio deliverables back into view.
        </p>
        <div className="state-actions">
          <button type="button" className="btn-primary" onClick={onResetFilters}>
            Reset all filters
          </button>
        </div>
      </section>
    );
  }

  const defaultRowCap = isOverloaded || totalFiltered > 75 ? PAGE_STEP : 60;
  const allExpanded = groups.every((group) =>
    openMap[group.key] !== undefined
      ? openMap[group.key]
      : hasActiveFilters
      ? true
      : group.defaultOpen
  );

  const toggleAllGroups = () => {
    const nextState = !allExpanded;
    const updated = {};
    for (const group of groups) {
      updated[group.key] = nextState;
    }
    setOpenMap(updated);
  };

  return (
    <section className="queue-container" aria-label="Work queue">
      {groups.length > 1 && (
        <div className="queue-controls-bar">
          <span>{groups.length} sections · click any job row for full details</span>
          <button type="button" className="text-link-btn" onClick={toggleAllGroups}>
            {allExpanded ? "Collapse all sections" : "Expand all sections"}
          </button>
        </div>
      )}
      {groups.map((group) => {
        const isOpen =
          openMap[group.key] !== undefined
            ? openMap[group.key]
            : hasActiveFilters
            ? true
            : group.defaultOpen;

        const currentCap = limitMap[group.key] || defaultRowCap;
        const visibleItems = group.items.slice(0, currentCap);
        const remaining = group.items.length - visibleItems.length;

        return (
          <div
            key={group.key}
            className={`group-card ${group.tone === "danger" ? "is-danger" : ""}`}
          >
            <button
              type="button"
              className="group-header"
              aria-expanded={isOpen}
              onClick={() =>
                setOpenMap((prev) => ({
                  ...prev,
                  [group.key]: !isOpen,
                }))
              }
            >
              <div className="group-header-left">
                <ChevronIcon expanded={isOpen} />
                <span className="group-title">{group.title}</span>
                {group.subtitle && <span className="group-subtitle">· {group.subtitle}</span>}
              </div>
              <span className="group-count">{group.items.length}</span>
            </button>

            {isOpen && (
              <>
                <div className="group-list">
                  {visibleItems.map((item) => (
                    <WorkRow
                      key={item.id}
                      item={item}
                      onSelectItem={onSelectItem}
                      onSelectOwner={onSelectOwner}
                    />
                  ))}
                </div>

                {remaining > 0 && (
                  <div className="group-footer">
                    <span>
                      Showing {visibleItems.length} of {group.items.length} in {group.title}
                    </span>
                    <div className="group-footer-actions">
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() =>
                          setLimitMap((prev) => ({
                            ...prev,
                            [group.key]: currentCap + PAGE_STEP,
                          }))
                        }
                      >
                        Show {Math.min(PAGE_STEP, remaining)} more
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() =>
                          setLimitMap((prev) => ({
                            ...prev,
                            [group.key]: group.items.length,
                          }))
                        }
                      >
                        Show all ({group.items.length})
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        );
      })}
    </section>
  );
}
