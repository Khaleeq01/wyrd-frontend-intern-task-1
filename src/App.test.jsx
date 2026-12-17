// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import App from "./App.jsx";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const workJson = JSON.parse(fs.readFileSync(path.join(rootDir, "data/work-items.json"), "utf8"));
const metaJson = JSON.parse(
  fs.readFileSync(path.join(rootDir, "data/people-and-clients.json"), "utf8")
);

describe("App integration tests", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.setAttribute("data-theme", "light");
    globalThis.fetch = vi.fn((url) => {
      if (String(url).includes("work-items.json")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(workJson),
        });
      }
      if (String(url).includes("people-and-clients.json")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(metaJson),
        });
      }
      return Promise.reject(new Error(`Unexpected fetch: ${url}`));
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("loads data/ and renders 10 am triage metrics, normal items, and detail drawer", async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "All work" })).toBeTruthy();
    });

    // KPI counts from real data
    const summaryRegion = screen.getByRole("region", { name: "10 am triage overview" });
    expect(within(summaryRegion).getByText("13")).toBeTruthy();
    expect(within(summaryRegion).getByText("10 overdue · 4 blocked")).toBeTruthy();
    expect(within(summaryRegion).getByText("5")).toBeTruthy();
    expect(within(summaryRegion).getByText("8")).toBeTruthy();

    // WRD-128 (blocked + 4d late) should be visible immediately; click to open detail drawer
    const wrd128Row = screen.getByRole("button", { name: /WRD-128/i });
    fireEvent.click(wrd128Row);

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Awaiting studio lock & talent wardrobe confirmation")).toBeTruthy();
    expect(within(dialog).getByText("Mihir Kapoor")).toBeTruthy();
    expect(within(dialog).getByText("Arjun Kale")).toBeTruthy();

    // Close drawer
    fireEvent.click(within(dialog).getByRole("button", { name: "Close job details" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("filters live data by search and client, and supports theme + empty/overloaded states", async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "All work" })).toBeTruthy();
    });

    // Initial theme is light; toggle switch moves between light and dark
    const themeSwitch = screen.getByRole("switch", { name: /Theme toggle/i });
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(themeSwitch.getAttribute("aria-checked")).toBe("false");

    fireEvent.click(themeSwitch);
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(themeSwitch.getAttribute("aria-checked")).toBe("true");

    fireEvent.click(themeSwitch);
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(themeSwitch.getAttribute("aria-checked")).toBe("false");

    // Search filters real items (e.g., WRD-104)
    const searchInput = screen.getByRole("searchbox", { name: "Search jobs" });
    fireEvent.change(searchInput, { target: { value: "WRD-104" } });
    expect(screen.getByText(/Showing/i).textContent).toContain("1");

    // Clear search
    fireEvent.click(screen.getByRole("button", { name: "Reset all filters" }));
    expect(screen.getByText(/Showing/i).textContent).toContain("50");

    // Empty state (0 items)
    fireEvent.click(screen.getByRole("button", { name: "Empty (0)" }));
    expect(screen.getByText("All quiet — no work items in tracker")).toBeTruthy();

    // Overloaded state (5x = 250 items)
    fireEvent.click(screen.getByRole("button", { name: "Preview Overloaded (250)" }));
    expect(screen.getByText(/5x volume simulation \(250 jobs\)/i)).toBeTruthy();

    const toolbar = screen.getByRole("region", { name: "Filter and sort work items" });
    expect(within(toolbar).getByText(/of 250 jobs/i)).toBeTruthy();
    expect(screen.getByText(/Showing 15 of 76 in Needs immediate action/i)).toBeTruthy();

    // Pagination expands rows in 5x mode
    fireEvent.click(screen.getAllByRole("button", { name: "Show 15 more" })[0]);
    expect(screen.getByText(/Showing 30 of 76 in Needs immediate action/i)).toBeTruthy();

    // Focus critical narrows down to needs_action items
    fireEvent.click(screen.getByRole("button", { name: "Focus critical" }));
    expect(within(toolbar).getByText(/of 250 jobs/i).textContent).toContain("76");
  });
});
