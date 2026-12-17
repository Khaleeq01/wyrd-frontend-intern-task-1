import { CloseIcon, SearchIcon } from "./Icons.jsx";

export function FilterToolbar({
  filters,
  onChangeFilter,
  onResetFilters,
  groupBy,
  sortBy,
  onChangeGroupBy,
  onChangeSortBy,
  people,
  clients,
  totalFiltered,
  totalItems,
  hasActiveFilters,
}) {
  const chips = [];
  if (filters.stage !== "all") {
    chips.push({ key: "stage", label: `Stage: ${filters.stage}` });
  }
  if (filters.client !== "all") {
    chips.push({ key: "client", label: `Client: ${filters.client}` });
  }
  if (filters.owner !== "all") {
    const person = people.find((p) => p.initials === filters.owner);
    chips.push({
      key: "owner",
      label: `Owner: ${person ? `${person.name} (${person.initials})` : filters.owner}`,
    });
  }
  if (filters.status !== "all") {
    const statusLabels = {
      needs_action: "Needs action",
      due_today: "Due today",
      overdue: "Overdue",
      active: "Active only",
      blocked: "Blocked",
      client_review: "Client review",
      in_progress: "In progress",
      todo: "To do",
      done: "Done",
    };
    chips.push({
      key: "status",
      label: `Status: ${statusLabels[filters.status] || filters.status}`,
    });
  }
  if (filters.priority !== "all") {
    chips.push({ key: "priority", label: `Priority: ${filters.priority}` });
  }
  if (filters.search.trim()) {
    chips.push({ key: "search", label: `Search: "${filters.search.trim()}"` });
  }

  return (
    <section className="toolbar-card" aria-label="Filter and sort work items">
      <div className="toolbar-main">
        <div className="search-box">
          <span className="search-icon">
            <SearchIcon />
          </span>
          <input
            type="search"
            className="search-input"
            value={filters.search}
            onChange={(e) => onChangeFilter("search", e.target.value)}
            placeholder="Search ID, job title, client, brand, or person..."
            aria-label="Search jobs"
          />
          {filters.search && (
            <button
              type="button"
              className="search-clear"
              onClick={() => onChangeFilter("search", "")}
              aria-label="Clear search"
            >
              <CloseIcon />
            </button>
          )}
        </div>

        <div className="select-group">
          <select
            className={`filter-select ${filters.status !== "all" ? "is-filtered" : ""}`}
            value={filters.status}
            onChange={(e) => onChangeFilter("status", e.target.value)}
            aria-label="Filter by status"
          >
            <option value="all">Status: All</option>
            <option value="needs_action">Needs action (late/blocked)</option>
            <option value="due_today">Due today</option>
            <option value="overdue">Overdue only</option>
            <option value="active">Active (exclude done)</option>
            <option value="blocked">Blocked</option>
            <option value="client_review">Client review</option>
            <option value="in_progress">In progress</option>
            <option value="todo">To do</option>
            <option value="done">Done</option>
          </select>

          <select
            className={`filter-select ${filters.client !== "all" ? "is-filtered" : ""}`}
            value={filters.client}
            onChange={(e) => onChangeFilter("client", e.target.value)}
            aria-label="Filter by client"
          >
            <option value="all">Client: All ({clients.length})</option>
            {clients.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            className={`filter-select ${filters.owner !== "all" ? "is-filtered" : ""}`}
            value={filters.owner}
            onChange={(e) => onChangeFilter("owner", e.target.value)}
            aria-label="Filter by owner"
          >
            <option value="all">Owner: All ({people.length})</option>
            {people.map((p) => (
              <option key={p.initials} value={p.initials}>
                {p.name} ({p.initials})
              </option>
            ))}
          </select>

          <select
            className={`filter-select ${filters.priority !== "all" ? "is-filtered" : ""}`}
            value={filters.priority}
            onChange={(e) => onChangeFilter("priority", e.target.value)}
            aria-label="Filter by priority"
          >
            <option value="all">Priority: All</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="normal">Normal</option>
            <option value="low">Low</option>
          </select>

          <select
            className="filter-select"
            value={groupBy}
            onChange={(e) => onChangeGroupBy(e.target.value)}
            aria-label="Group jobs by"
          >
            <option value="triage">Group: Triage</option>
            <option value="client">Group: Client</option>
            <option value="status">Group: Status</option>
            <option value="none">Group: Flat list</option>
          </select>

          <select
            className="filter-select"
            value={sortBy}
            onChange={(e) => onChangeSortBy(e.target.value)}
            aria-label="Sort jobs by"
          >
            <option value="urgency">Sort: Urgency</option>
            <option value="due">Sort: Due date</option>
            <option value="priority">Sort: Priority</option>
            <option value="client">Sort: Client</option>
          </select>
        </div>
      </div>

      <div className="toolbar-meta">
        <div className="chip-row">
          <span>
            Showing <strong>{totalFiltered}</strong> of {totalItems} jobs
          </span>
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              className="active-chip"
              onClick={() => onChangeFilter(chip.key, chip.key === "search" ? "" : "all")}
              title="Remove filter"
            >
              <span>{chip.label}</span>
              <CloseIcon size={11} />
            </button>
          ))}
        </div>

        {hasActiveFilters && (
          <button type="button" className="text-link-btn" onClick={onResetFilters}>
            Reset all filters
          </button>
        )}
      </div>
    </section>
  );
}
