/**
 * Pure domain logic for transforming studio work items, people, and clients
 * into a 10 am triage view, health metrics, filter queries, and 5x scale simulation.
 */

export const PRODUCTION_STAGES = ["Shoots", "Post", "Deliveries"];

const TYPE_TO_STAGE = {
  "Shoot Prep": "Shoots",
  Script: "Shoots",
  Storyboard: "Shoots",
  "Offline Cut": "Post",
  "Online Cut": "Post",
  "Edit Feedback": "Post",
  "Colour Grade": "Post",
  "Sound Mix": "Post",
  Thumbnail: "Post",
  "Caption Copy": "Post",
  "Final Delivery": "Deliveries",
};

export const STATUS_META = {
  blocked: { key: "blocked", label: "Blocked", order: 0 },
  client_review: { key: "client_review", label: "Client review", order: 1 },
  in_progress: { key: "in_progress", label: "In progress", order: 2 },
  todo: { key: "todo", label: "To do", order: 3 },
  done: { key: "done", label: "Done", order: 4 },
};

export const PRIORITY_META = {
  urgent: { key: "urgent", label: "Urgent", weight: 4 },
  high: { key: "high", label: "High", weight: 3 },
  normal: { key: "normal", label: "Normal", weight: 2 },
  low: { key: "low", label: "Low", weight: 1 },
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Parses an ISO YYYY-MM-DD date string into a UTC midnight timestamp (ms).
 * Avoids local timezone drift when computing day differences.
 */
export function parseIsoUtcMs(iso) {
  if (!iso || typeof iso !== "string") return 0;
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

/**
 * Adds a whole number of days to an ISO YYYY-MM-DD string in UTC.
 */
export function addDaysIso(iso, deltaDays) {
  const dt = new Date(parseIsoUtcMs(iso));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

/**
 * Returns (due - today) in whole days. Negative = overdue, 0 = due today.
 */
export function diffIsoDays(dueIso, todayIso) {
  const MS_PER_DAY = 86_400_000;
  return Math.round((parseIsoUtcMs(dueIso) - parseIsoUtcMs(todayIso)) / MS_PER_DAY);
}

export function formatShortDate(iso) {
  if (!iso) return "";
  const [, month, day] = iso.split("-").map(Number);
  return `${MONTHS[(month || 1) - 1]} ${day}`;
}

export function formatLongDate(iso) {
  if (!iso) return "";
  const dt = new Date(parseIsoUtcMs(iso));
  const wd = WEEKDAYS[dt.getUTCDay()];
  const [, month, day, year] = [
    null,
    MONTHS[dt.getUTCMonth()],
    dt.getUTCDate(),
    dt.getUTCFullYear(),
  ];
  return `${wd}, ${month} ${day}, ${year}`;
}

export function getStageForType(type) {
  return TYPE_TO_STAGE[type] || "Post";
}

export function buildPeopleIndex(people = []) {
  const map = new Map();
  for (const person of people) {
    map.set(person.initials, person);
  }
  return map;
}

/**
 * Computes urgency, timing, stage, and resolved owner objects for one work item.
 */
export function enrichWorkItem(item, today, peopleIndex = new Map()) {
  const isDone = item.status === "done";
  const isBlocked = item.status === "blocked";
  const isClientReview = item.status === "client_review";
  const daysDelta = diffIsoDays(item.due, today);
  const isOverdue = !isDone && daysDelta < 0;
  const isDueToday = !isDone && daysDelta === 0;
  const daysOverdue = isOverdue ? Math.abs(daysDelta) : 0;
  const priorityWeight = PRIORITY_META[item.priority]?.weight ?? 2;
  const stage = getStageForType(item.type);

  let triageBucket = "later";
  if (isDone) {
    triageBucket = "done";
  } else if (isOverdue || isBlocked) {
    triageBucket = "attention";
  } else if (isDueToday) {
    triageBucket = "today";
  } else if (daysDelta <= 7) {
    triageBucket = "week";
  }

  let urgencyScore = 0;
  if (!isDone) {
    if (isBlocked && isOverdue) {
      urgencyScore = 10000 + daysOverdue * 250 + priorityWeight * 60;
    } else if (isOverdue) {
      urgencyScore = 6000 + daysOverdue * 250 + priorityWeight * 60;
    } else if (isBlocked) {
      urgencyScore = 4200 + priorityWeight * 60 - Math.max(daysDelta, 0) * 15;
    } else if (isDueToday) {
      urgencyScore = 3200 + priorityWeight * 60 + (isClientReview ? 20 : 0);
    } else if (daysDelta <= 7) {
      urgencyScore = 2000 + priorityWeight * 50 - daysDelta * 30;
    } else {
      urgencyScore = 1000 + priorityWeight * 40 - daysDelta * 10;
    }
  }

  const dueFormatted = formatShortDate(item.due);
  let dueRelativeLabel = dueFormatted;
  if (isDone) {
    dueRelativeLabel = `Done · ${dueFormatted}`;
  } else if (daysDelta < 0) {
    dueRelativeLabel = `${daysOverdue}d late`;
  } else if (daysDelta === 0) {
    dueRelativeLabel = "Due today";
  } else if (daysDelta === 1) {
    dueRelativeLabel = "Tomorrow";
  } else if (daysDelta <= 7) {
    dueRelativeLabel = `In ${daysDelta}d`;
  }

  const ownerDetails = (item.owners || []).map((initials) => {
    const person = peopleIndex.get(initials);
    return (
      person || {
        initials,
        name: initials,
        role: "Team member",
      }
    );
  });

  return {
    ...item,
    stage,
    isDone,
    isBlocked,
    isClientReview,
    isOverdue,
    isDueToday,
    daysDelta,
    daysOverdue,
    priorityWeight,
    triageBucket,
    urgencyScore,
    dueFormatted,
    dueRelativeLabel,
    ownerDetails,
    needsAttention: !isDone && (isOverdue || isBlocked),
  };
}

/**
 * Builds a deterministic 5x overloaded dataset (250 items) derived from real data/work-items.json.
 * Wave 0 preserves the original 50 jobs verbatim; Waves 1-4 shift IDs, dates, and mild status mix
 * so realistic studio stress patterns scale proportionally.
 */
export function buildOverloadedDataset(baseItems = [], today = "2026-11-20", multiplier = 5) {
  if (!baseItems.length || multiplier <= 1) return [...baseItems];

  const dateOffsets = [0, -1, 1, -2, 3];
  const waveLabels = ["", " [W2]", " [W3]", " [W4]", " [W5]"];
  const expanded = [];
  let nextNum = 101;

  for (let wave = 0; wave < multiplier; wave++) {
    const offset = dateOffsets[wave % dateOffsets.length];
    for (let idx = 0; idx < baseItems.length; idx++) {
      const src = baseItems[idx];
      if (wave === 0) {
        expanded.push({ ...src });
        nextNum++;
        continue;
      }

      const id = `WRD-${nextNum}`;
      nextNum++;
      const shiftedDue = addDaysIso(src.due, offset + ((idx + wave) % 3) - 1);

      // Keep realistic status balance across waves while letting blocked/overdue stress compound
      let status = src.status;
      if (src.status === "todo" && (idx + wave) % 7 === 0) {
        status = "blocked";
      } else if (src.status === "in_progress" && (idx + wave) % 9 === 0) {
        status = "client_review";
      }

      let priority = src.priority;
      if (status !== "done" && shiftedDue < today && src.priority === "normal" && (idx + wave) % 5 === 0) {
        priority = "high";
      }

      const blocker =
        status === "blocked"
          ? src.blocker || "Awaiting client feedback / asset handoff in queue"
          : undefined;

      expanded.push({
        ...src,
        id,
        title: `${src.title}${waveLabels[wave] || ""}`,
        status,
        priority,
        due: shiftedDue,
        ...(blocker ? { blocker } : {}),
      });
    }
  }

  return expanded;
}

/**
 * Computes studio-wide triage KPIs, client risk breakdown, and team load metrics
 * from enriched items.
 */
export function computeStudioMetrics(enrichedItems, people = [], clients = []) {
  const summary = {
    total: enrichedItems.length,
    active: 0,
    done: 0,
    overdue: 0,
    blocked: 0,
    needsAttention: 0,
    dueToday: 0,
    thisWeek: 0,
    later: 0,
    clientReview: 0,
    clientReviewOverdue: 0,
    urgentActive: 0,
    highActive: 0,
  };

  const stageCounts = {
    all: { active: 0, total: 0 },
    Shoots: { active: 0, total: 0 },
    Post: { active: 0, total: 0 },
    Deliveries: { active: 0, total: 0 },
  };

  const statusCounts = {
    todo: 0,
    in_progress: 0,
    client_review: 0,
    blocked: 0,
    done: 0,
  };

  const clientMap = new Map();
  for (const c of clients) {
    clientMap.set(c.name, {
      name: c.name,
      brands: c.brands || [],
      total: 0,
      active: 0,
      overdue: 0,
      blocked: 0,
      dueToday: 0,
      clientReview: 0,
      done: 0,
      riskScore: 0,
    });
  }

  const ownerMap = new Map();
  for (const p of people) {
    ownerMap.set(p.initials, {
      initials: p.initials,
      name: p.name,
      role: p.role,
      active: 0,
      overdue: 0,
      blocked: 0,
      dueToday: 0,
      clientReview: 0,
      done: 0,
    });
  }

  for (const item of enrichedItems) {
    statusCounts[item.status] = (statusCounts[item.status] || 0) + 1;
    stageCounts.all.total += 1;
    stageCounts[item.stage].total += 1;

    if (!clientMap.has(item.client)) {
      clientMap.set(item.client, {
        name: item.client,
        brands: [item.brand].filter(Boolean),
        total: 0,
        active: 0,
        overdue: 0,
        blocked: 0,
        dueToday: 0,
        clientReview: 0,
        done: 0,
        riskScore: 0,
      });
    }
    const clientEntry = clientMap.get(item.client);
    clientEntry.total += 1;

    if (item.isDone) {
      summary.done += 1;
      clientEntry.done += 1;
      for (const owner of item.owners || []) {
        if (ownerMap.has(owner)) ownerMap.get(owner).done += 1;
      }
      continue;
    }

    summary.active += 1;
    stageCounts.all.active += 1;
    stageCounts[item.stage].active += 1;

    if (item.isOverdue) summary.overdue += 1;
    if (item.isBlocked) summary.blocked += 1;
    if (item.needsAttention) summary.needsAttention += 1;
    if (item.isDueToday) summary.dueToday += 1;
    if (item.triageBucket === "week") summary.thisWeek += 1;
    if (item.triageBucket === "later") summary.later += 1;
    if (item.isClientReview) {
      summary.clientReview += 1;
      if (item.isOverdue) summary.clientReviewOverdue += 1;
    }
    if (item.priority === "urgent") summary.urgentActive += 1;
    if (item.priority === "high") summary.highActive += 1;

    clientEntry.active += 1;
    if (item.isOverdue) clientEntry.overdue += 1;
    if (item.isBlocked) clientEntry.blocked += 1;
    if (item.isDueToday) clientEntry.dueToday += 1;
    if (item.isClientReview) clientEntry.clientReview += 1;

    for (const owner of item.owners || []) {
      if (!ownerMap.has(owner)) {
        ownerMap.set(owner, {
          initials: owner,
          name: owner,
          role: "Team member",
          active: 0,
          overdue: 0,
          blocked: 0,
          dueToday: 0,
          clientReview: 0,
          done: 0,
        });
      }
      const oEntry = ownerMap.get(owner);
      oEntry.active += 1;
      if (item.isOverdue) oEntry.overdue += 1;
      if (item.isBlocked) oEntry.blocked += 1;
      if (item.isDueToday) oEntry.dueToday += 1;
      if (item.isClientReview) oEntry.clientReview += 1;
    }
  }

  const clientHealth = Array.from(clientMap.values())
    .map((c) => {
      const riskScore = c.overdue * 4 + c.blocked * 3 + c.dueToday * 1.5;
      let healthStatus = "on_track";
      if (c.overdue >= 3 || (c.overdue >= 2 && c.blocked >= 1)) {
        healthStatus = "at_risk";
      } else if (c.overdue > 0 || c.blocked > 0 || c.dueToday > 0) {
        healthStatus = "watch";
      }
      return { ...c, riskScore, healthStatus };
    })
    .sort((a, b) => b.riskScore - a.riskScore || b.active - a.active || a.name.localeCompare(b.name));

  const ownerValues = Array.from(ownerMap.values());
  const maxOwnerActive = Math.max(1, ...ownerValues.map((o) => o.active));
  const avgActive =
    ownerValues.length > 0
      ? ownerValues.reduce((sum, o) => sum + o.active, 0) / ownerValues.length
      : 0;
  const heavyThreshold = Math.max(10, Math.round(avgActive * 1.25));

  const teamLoad = ownerValues
    .map((o) => {
      const isOverloaded = o.active >= heavyThreshold || o.overdue >= Math.max(4, Math.round(avgActive * 0.5));
      const loadPct = Math.round((o.active / maxOwnerActive) * 100);
      return {
        ...o,
        isOverloaded,
        loadPct,
      };
    })
    .sort((a, b) => b.active + b.overdue * 1.5 - (a.active + a.overdue * 1.5) || a.name.localeCompare(b.name));

  return {
    summary,
    stageCounts,
    statusCounts,
    clientHealth,
    teamLoad,
  };
}

/**
 * Filters enriched items across stage, client, owner, status/triage, priority, and search text.
 */
export function filterWorkItems(enrichedItems, filters) {
  const {
    stage = "all",
    client = "all",
    owner = "all",
    status = "all",
    priority = "all",
    search = "",
  } = filters || {};

  const query = search.trim().toLowerCase();

  return enrichedItems.filter((item) => {
    if (stage !== "all" && item.stage !== stage) return false;
    if (client !== "all" && item.client !== client) return false;
    if (owner !== "all" && !(item.owners || []).includes(owner)) return false;
    if (priority !== "all" && item.priority !== priority) return false;

    if (status === "needs_action") {
      if (!item.needsAttention) return false;
    } else if (status === "overdue") {
      if (!item.isOverdue) return false;
    } else if (status === "due_today") {
      if (!item.isDueToday) return false;
    } else if (status === "active") {
      if (item.isDone) return false;
    } else if (status !== "all" && item.status !== status) {
      return false;
    }

    if (query) {
      const haystack = [
        item.id,
        item.title,
        item.client,
        item.brand,
        item.type,
        item.stage,
        item.blocker || "",
        ...item.ownerDetails.flatMap((o) => [o.initials, o.name, o.role]),
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

export function sortWorkItems(items, sortBy = "urgency") {
  const copy = [...items];
  copy.sort((a, b) => {
    if (sortBy === "due") {
      if (a.isDone !== b.isDone) return a.isDone ? 1 : -1;
      return a.daysDelta - b.daysDelta || b.urgencyScore - a.urgencyScore;
    }
    if (sortBy === "priority") {
      if (a.isDone !== b.isDone) return a.isDone ? 1 : -1;
      return b.priorityWeight - a.priorityWeight || a.daysDelta - b.daysDelta;
    }
    if (sortBy === "client") {
      return a.client.localeCompare(b.client) || b.urgencyScore - a.urgencyScore;
    }
    // default: urgency
    return b.urgencyScore - a.urgencyScore || a.daysDelta - b.daysDelta || a.id.localeCompare(b.id);
  });
  return copy;
}

/**
 * Groups filtered items into sections for fast scanning.
 */
export function groupWorkItems(filteredItems, groupBy = "triage", sortBy = "urgency") {
  const sorted = sortWorkItems(filteredItems, sortBy);

  if (groupBy === "none") {
    return [
      {
        key: "all",
        title: "All matching jobs",
        tone: "neutral",
        defaultOpen: true,
        items: sorted,
      },
    ];
  }

  if (groupBy === "client") {
    const buckets = new Map();
    for (const item of sorted) {
      if (!buckets.has(item.client)) buckets.set(item.client, []);
      buckets.get(item.client).push(item);
    }
    return Array.from(buckets.entries())
      .map(([clientName, items]) => {
        const late = items.filter((i) => i.isOverdue).length;
        const blocked = items.filter((i) => i.isBlocked).length;
        return {
          key: `client:${clientName}`,
          title: clientName,
          subtitle: `${late} late · ${blocked} blocked`,
          tone: late > 0 || blocked > 0 ? "danger" : "neutral",
          defaultOpen: true,
          items,
        };
      })
      .sort((a, b) => {
        const aRisk = a.items.filter((i) => i.needsAttention).length;
        const bRisk = b.items.filter((i) => i.needsAttention).length;
        return bRisk - aRisk || a.title.localeCompare(b.title);
      });
  }

  if (groupBy === "status") {
    const order = ["blocked", "client_review", "in_progress", "todo", "done"];
    const toneMap = {
      blocked: "danger",
      client_review: "info",
      in_progress: "warn",
      todo: "neutral",
      done: "success",
    };
    return order
      .map((st) => {
        const items = sorted.filter((i) => i.status === st);
        return {
          key: `status:${st}`,
          title: STATUS_META[st].label,
          tone: toneMap[st],
          defaultOpen: st !== "done",
          items,
        };
      })
      .filter((g) => g.items.length > 0);
  }

  // Default: triage buckets
  const triageSpecs = [
    {
      key: "attention",
      title: "Needs immediate action",
      subtitle: "Overdue & blocked jobs",
      tone: "danger",
      defaultOpen: true,
    },
    {
      key: "today",
      title: "Due today",
      subtitle: "On the clock before EOD",
      tone: "warn",
      defaultOpen: true,
    },
    {
      key: "week",
      title: "Next 7 days",
      subtitle: "Upcoming studio milestones",
      tone: "neutral",
      defaultOpen: true,
    },
    {
      key: "later",
      title: "Scheduled later",
      subtitle: "Beyond 7 days",
      tone: "muted",
      defaultOpen: false,
    },
    {
      key: "done",
      title: "Completed",
      subtitle: "Shipped & closed",
      tone: "success",
      defaultOpen: false,
    },
  ];

  return triageSpecs
    .map((spec) => ({
      ...spec,
      items: sorted.filter((item) => item.triageBucket === spec.key),
    }))
    .filter((group) => group.items.length > 0);
}
