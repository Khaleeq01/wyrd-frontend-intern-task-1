import { PRIORITY_META, STATUS_META } from "../domain/workModel.js";
import { StatusIcon } from "./Icons.jsx";

export function StatusPill({ status }) {
  const meta = STATUS_META[status] || { label: status };
  return (
    <span className={`status-pill is-${status}`}>
      <StatusIcon status={status} />
      <span>{meta.label}</span>
    </span>
  );
}

export function PriorityBadge({ priority, showNormal = false }) {
  if (!priority || (priority === "normal" && !showNormal)) {
    return null;
  }
  const label = PRIORITY_META[priority]?.label || priority;
  return <span className={`priority-badge is-${priority}`}>{label}</span>;
}
