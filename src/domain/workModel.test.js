import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildOverloadedDataset,
  buildPeopleIndex,
  computeStudioMetrics,
  diffIsoDays,
  enrichWorkItem,
  filterWorkItems,
  groupWorkItems,
} from "./workModel.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");
const workData = JSON.parse(fs.readFileSync(path.join(rootDir, "data/work-items.json"), "utf8"));
const metaData = JSON.parse(fs.readFileSync(path.join(rootDir, "data/people-and-clients.json"), "utf8"));

describe("workModel domain logic on real studio dataset", () => {
  const peopleIndex = buildPeopleIndex(metaData.people);
  const enriched = workData.items.map((item) =>
    enrichWorkItem(item, workData.today, peopleIndex)
  );

  it("computes UTC date differences accurately", () => {
    expect(diffIsoDays("2026-11-16", "2026-11-20")).toBe(-4);
    expect(diffIsoDays("2026-11-20", "2026-11-20")).toBe(0);
    expect(diffIsoDays("2026-11-25", "2026-11-20")).toBe(5);
  });

  it("surfaces exact studio triage counts from data/work-items.json", () => {
    const metrics = computeStudioMetrics(enriched, metaData.people, metaData.clients);

    expect(metrics.summary.total).toBe(50);
    expect(metrics.summary.active).toBe(41);
    expect(metrics.summary.done).toBe(9);
    expect(metrics.summary.overdue).toBe(10);
    expect(metrics.summary.blocked).toBe(4);
    // WRD-128 is both overdue and blocked, so 10 + 4 - 1 = 13 unique attention items
    expect(metrics.summary.needsAttention).toBe(13);
    expect(metrics.summary.dueToday).toBe(5);
    expect(metrics.summary.clientReview).toBe(8);
    expect(metrics.summary.clientReviewOverdue).toBe(3);

    // Every item lands in exactly one triage bucket
    const bucketSum =
      metrics.summary.needsAttention +
      metrics.summary.dueToday +
      metrics.summary.thisWeek +
      metrics.summary.later +
      metrics.summary.done;
    expect(bucketSum).toBe(50);
  });

  it("ranks overdue + blocked work at the very top of Needs immediate action", () => {
    const groups = groupWorkItems(enriched, "triage", "urgency");
    expect(groups[0].key).toBe("attention");
    expect(groups[0].items[0].id).toBe("WRD-128");
    expect(groups[0].items[0].isBlocked).toBe(true);
    expect(groups[0].items[0].isOverdue).toBe(true);
    expect(groups[0].items[0].dueRelativeLabel).toBe("4d late");
  });

  it("identifies at-risk clients and overloaded team members", () => {
    const metrics = computeStudioMetrics(enriched, metaData.people, metaData.clients);
    const topRiskClient = metrics.clientHealth[0];
    expect(["Bloom Skincare", "Sunrise Foods"]).toContain(topRiskClient.name);

    const sd = metrics.teamLoad.find((p) => p.initials === "SD");
    const mk = metrics.teamLoad.find((p) => p.initials === "MK");
    expect(sd.active).toBe(12);
    expect(sd.isOverloaded).toBe(true);
    expect(mk.active).toBe(11);
    expect(mk.overdue).toBe(4);
    expect(mk.isOverloaded).toBe(true);
  });

  it("filters accurately by stage, client, owner (including full name search), and status", () => {
    const shoots = filterWorkItems(enriched, { stage: "Shoots" });
    const post = filterWorkItems(enriched, { stage: "Post" });
    const deliveries = filterWorkItems(enriched, { stage: "Deliveries" });
    expect(shoots.length + post.length + deliveries.length).toBe(50);

    const sanaItems = filterWorkItems(enriched, { search: "Sana Dutt" });
    expect(sanaItems.every((i) => i.owners.includes("SD"))).toBe(true);
    expect(sanaItems.length).toBeGreaterThan(10);

    const bloomAttention = filterWorkItems(enriched, {
      client: "Bloom Skincare",
      status: "needs_action",
    });
    expect(bloomAttention.every((i) => i.client === "Bloom Skincare" && i.needsAttention)).toBe(true);
    expect(bloomAttention.length).toBe(4);
  });

  it("handles empty (0) and overloaded (5x = 250) datasets cleanly", () => {
    const emptyMetrics = computeStudioMetrics([], metaData.people, metaData.clients);
    expect(emptyMetrics.summary.total).toBe(0);
    expect(emptyMetrics.summary.needsAttention).toBe(0);
    expect(groupWorkItems([], "triage")).toEqual([]);

    const overloadedRaw = buildOverloadedDataset(workData.items, workData.today, 5);
    expect(overloadedRaw.length).toBe(250);
    expect(new Set(overloadedRaw.map((i) => i.id)).size).toBe(250);

    const overloadedEnriched = overloadedRaw.map((item) =>
      enrichWorkItem(item, workData.today, peopleIndex)
    );
    const overloadedMetrics = computeStudioMetrics(
      overloadedEnriched,
      metaData.people,
      metaData.clients
    );
    expect(overloadedMetrics.summary.total).toBe(250);
    expect(overloadedMetrics.summary.overdue).toBeGreaterThan(40);
    expect(overloadedMetrics.summary.blocked).toBeGreaterThanOrEqual(20);
  });
});
