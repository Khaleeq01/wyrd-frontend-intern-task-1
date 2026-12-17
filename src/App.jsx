import { useEffect, useMemo, useState } from "react";
import { FilterToolbar } from "./components/FilterToolbar.jsx";
import { AlertIcon, MenuIcon, MoonIcon, SunIcon } from "./components/Icons.jsx";
import { JobDetailDrawer } from "./components/JobDetailDrawer.jsx";
import { Sidebar } from "./components/Sidebar.jsx";
import { TriageSummary } from "./components/TriageSummary.jsx";
import { WorkQueue } from "./components/WorkQueue.jsx";
import {
  buildOverloadedDataset,
  buildPeopleIndex,
  computeStudioMetrics,
  enrichWorkItem,
  filterWorkItems,
  formatLongDate,
  groupWorkItems,
} from "./domain/workModel.js";

const INITIAL_FILTERS = {
  stage: "all",
  client: "all",
  owner: "all",
  status: "all",
  priority: "all",
  search: "",
};

export default function App() {
  const [workData, setWorkData] = useState(null);
  const [metaData, setMetaData] = useState(null);
  const [error, setError] = useState(null);

  const [datasetMode, setDatasetMode] = useState("normal"); // normal | empty | overloaded
  const [statusOverrides, setStatusOverrides] = useState({});
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [groupBy, setGroupBy] = useState("triage");
  const [sortBy, setSortBy] = useState("urgency");
  const [selectedItemId, setSelectedItemId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem("studio-theme-mode");
      if (saved === "dark" || saved === "light") return saved;
    } catch {
      // ignore storage errors in restricted contexts
    }
    return "light";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      try {
        localStorage.setItem("studio-theme-mode", next);
      } catch {
        // ignore storage errors in restricted contexts
      }
      return next;
    });
  };

  useEffect(() => {
    let active = true;
    async function loadStudioData() {
      try {
        const [workRes, metaRes] = await Promise.all([
          fetch("./data/work-items.json"),
          fetch("./data/people-and-clients.json"),
        ]);
        if (!workRes.ok || !metaRes.ok) {
          throw new Error("Could not load studio JSON files from data/.");
        }
        const [workJson, metaJson] = await Promise.all([workRes.json(), metaRes.json()]);
        if (active) {
          setWorkData(workJson);
          setMetaData(metaJson);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load workspace data.");
        }
      }
    }
    loadStudioData();
    return () => {
      active = false;
    };
  }, []);

  const peopleIndex = useMemo(
    () => buildPeopleIndex(metaData?.people || []),
    [metaData]
  );

  const rawItemsForMode = useMemo(() => {
    if (!workData) return [];
    if (datasetMode === "empty") return [];
    if (datasetMode === "overloaded") {
      return buildOverloadedDataset(workData.items, workData.today, 5);
    }
    return workData.items;
  }, [workData, datasetMode]);

  const enrichedItems = useMemo(() => {
    if (!workData) return [];
    return rawItemsForMode.map((item) => {
      const overriddenStatus = statusOverrides[item.id];
      const effectiveItem = overriddenStatus ? { ...item, status: overriddenStatus } : item;
      return enrichWorkItem(effectiveItem, workData.today, peopleIndex);
    });
  }, [rawItemsForMode, statusOverrides, workData, peopleIndex]);

  const metrics = useMemo(
    () =>
      computeStudioMetrics(
        enrichedItems,
        metaData?.people || [],
        metaData?.clients || []
      ),
    [enrichedItems, metaData]
  );

  const filteredItems = useMemo(
    () => filterWorkItems(enrichedItems, filters),
    [enrichedItems, filters]
  );

  const groupedItems = useMemo(
    () => groupWorkItems(filteredItems, groupBy, sortBy),
    [filteredItems, groupBy, sortBy]
  );

  const selectedItem = useMemo(
    () => enrichedItems.find((i) => i.id === selectedItemId) || null,
    [enrichedItems, selectedItemId]
  );

  const hasActiveFilters = useMemo(
    () =>
      filters.stage !== "all" ||
      filters.client !== "all" ||
      filters.owner !== "all" ||
      filters.status !== "all" ||
      filters.priority !== "all" ||
      filters.search.trim() !== "",
    [filters]
  );

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const toggleFilter = (key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: prev[key] === value ? "all" : value,
    }));
  };

  const resetFilters = () => setFilters(INITIAL_FILTERS);

  const handleModeSwitch = (mode) => {
    setDatasetMode(mode);
    setSelectedItemId(null);
    setStatusOverrides({});
  };

  const handleStatusUpdate = (id, nextStatus) => {
    setStatusOverrides((prev) => ({ ...prev, [id]: nextStatus }));
  };

  const overrideCount = Object.keys(statusOverrides).length;

  if (error) {
    return (
      <main className="main-content">
        <div className="workspace-inner">
          <div className="state-card">
            <h1 className="state-title">Unable to load studio data</h1>
            <p className="state-desc">{error}</p>
          </div>
        </div>
      </main>
    );
  }

  if (!workData || !metaData) {
    return (
      <main className="main-content">
        <div className="workspace-inner">
          <div className="state-card">
            <h1 className="state-title">Loading 10 am workspace…</h1>
            <p className="state-desc">Reading jobs, clients, and team roster from data/.</p>
          </div>
        </div>
      </main>
    );
  }

  const pageTitle =
    filters.client !== "all"
      ? filters.client
      : filters.stage !== "all"
      ? filters.stage
      : "All work";

  return (
    <div className="app-shell">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        stageFilter={filters.stage}
        clientFilter={filters.client}
        onSelectStage={(stage) => updateFilter("stage", stage)}
        onSelectClient={(client) => updateFilter("client", client)}
        stageCounts={metrics.stageCounts}
        clientHealth={metrics.clientHealth}
        today={workData.today}
      />

      <main className="main-content">
        <div className="workspace-inner">
          <header className="topbar">
            <div className="topbar-left">
              <button
                type="button"
                className="mobile-menu-btn"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open workspace navigation"
              >
                <MenuIcon />
                {(filters.stage !== "all" || filters.client !== "all") && (
                  <span className="mobile-menu-badge" aria-hidden="true" />
                )}
              </button>

              <div>
                <div className="eyebrow-row">
                  <p className="eyebrow">Production Standup</p>
                  <span className="date-chip">Today: {formatLongDate(workData.today)}</span>
                </div>
                <h1 className="page-title">{pageTitle}</h1>
                <p className="page-subtitle">
                  {metrics.summary.total === 0
                    ? "0 jobs loaded"
                    : `${metrics.summary.active} active across ${metrics.clientHealth.length} clients · ${metrics.summary.needsAttention} need attention now`}
                </p>
              </div>
            </div>

            <div className="topbar-controls">
              <div className="segmented" role="group" aria-label="Dataset state">
                <button
                  type="button"
                  className={`segmented-btn ${datasetMode === "normal" ? "is-active" : ""}`}
                  onClick={() => handleModeSwitch("normal")}
                >
                  Normal (50)
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${datasetMode === "empty" ? "is-active" : ""}`}
                  onClick={() => handleModeSwitch("empty")}
                >
                  Empty (0)
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${
                    datasetMode === "overloaded" ? "is-active is-overload" : ""
                  }`}
                  onClick={() => handleModeSwitch("overloaded")}
                >
                  5x Load (250)
                </button>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={theme === "dark"}
                className={`theme-toggle ${theme === "dark" ? "is-dark" : ""}`}
                onClick={handleToggleTheme}
                aria-label={`Theme toggle: currently ${theme} mode, switch to ${
                  theme === "light" ? "dark" : "light"
                } mode`}
              >
                <span className={`theme-option ${theme === "light" ? "is-active" : ""}`}>
                  <SunIcon size={13} />
                  <span>Light</span>
                </span>
                <span className="theme-switch-track" aria-hidden="true">
                  <span className="theme-switch-thumb" />
                </span>
                <span className={`theme-option ${theme === "dark" ? "is-active" : ""}`}>
                  <MoonIcon size={13} />
                  <span>Dark</span>
                </span>
              </button>
            </div>
          </header>

          {datasetMode === "overloaded" && (
            <div className="notice-banner is-overload" role="status">
              <div className="notice-lead">
                <span className="notice-icon">
                  <AlertIcon />
                </span>
                <span>
                  <strong>5x volume simulation (250 jobs):</strong>{" "}
                  {metrics.summary.needsAttention} jobs need immediate action (
                  {metrics.summary.overdue} late, {metrics.summary.blocked} blocked). Sections are
                  paginated to keep triage fast.
                </span>
              </div>
              <button
                type="button"
                className="notice-action"
                onClick={() => updateFilter("status", "needs_action")}
              >
                Focus critical
              </button>
            </div>
          )}

          {overrideCount > 0 && (
            <div className="notice-banner is-edits" role="status">
              <div className="notice-lead">
                <span>
                  {overrideCount} local standup status{" "}
                  {overrideCount === 1 ? "change" : "changes"} active in this session.
                </span>
              </div>
              <button
                type="button"
                className="notice-action"
                onClick={() => setStatusOverrides({})}
              >
                Reset edits
              </button>
            </div>
          )}

          <TriageSummary
            metrics={metrics}
            today={workData.today}
            statusFilter={filters.status}
            clientFilter={filters.client}
            ownerFilter={filters.owner}
            onToggleStatus={(st) => toggleFilter("status", st)}
            onToggleClient={(cl) => toggleFilter("client", cl)}
            onToggleOwner={(ow) => toggleFilter("owner", ow)}
          />

          <FilterToolbar
            filters={filters}
            onChangeFilter={updateFilter}
            onResetFilters={resetFilters}
            groupBy={groupBy}
            sortBy={sortBy}
            onChangeGroupBy={setGroupBy}
            onChangeSortBy={setSortBy}
            people={metaData.people}
            clients={metaData.clients}
            totalFiltered={filteredItems.length}
            totalItems={enrichedItems.length}
            hasActiveFilters={hasActiveFilters}
          />

          <WorkQueue
            groups={groupedItems}
            totalRawItems={enrichedItems.length}
            totalFiltered={filteredItems.length}
            hasActiveFilters={hasActiveFilters}
            isOverloaded={datasetMode === "overloaded"}
            onSelectItem={(item) => setSelectedItemId(item.id)}
            onSelectOwner={(initials) => toggleFilter("owner", initials)}
            onResetFilters={resetFilters}
            onSwitchDatasetMode={handleModeSwitch}
          />
        </div>
      </main>

      <JobDetailDrawer
        item={selectedItem}
        teamLoad={metrics.teamLoad}
        onClose={() => setSelectedItemId(null)}
        onUpdateStatus={handleStatusUpdate}
        onFilterClient={(cl) => updateFilter("client", cl)}
        onFilterOwner={(ow) => updateFilter("owner", ow)}
      />
    </div>
  );
}
