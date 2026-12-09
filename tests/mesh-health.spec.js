import { expect, test } from "@playwright/test";

const card = (page) => page.locator("tplink-deco-mesh-card");

async function setup(page, options = {}) {
  await page.goto("/demo/");
  await expect(card(page).locator(".node")).toHaveCount(4);
  await card(page).evaluate((element, options) => {
    const registry = [];
    const states = {};
    const report = {
      status: "completed",
      checked_at: "2026-12-09T12:00:00Z",
      nodes_total: 4,
      nodes_responding: 1,
      nodes: [
        {
          name: "Living Room",
          role: "main",
          connections: [],
          status: "replied",
          packets_sent: 5,
          packets_received: 5,
          average_latency_ms: 2.4,
        },
        {
          name: "Hallway",
          role: "satellite",
          connections: ["2.4 GHz", "5 GHz"],
          status: "no_reply",
          packets_sent: 5,
          packets_received: 0,
          average_latency_ms: null,
        },
        {
          name: "Garage",
          role: "satellite",
          connections: ["LAN"],
          status: "no_address",
        },
        {
          name: "Study Room",
          role: "satellite",
          connections: [],
          status: "probe_unavailable",
        },
      ],
    };
    const add = (entry, id, key, state, attributes) => {
      registry.push({
        config_entry_id: entry,
        device_id: entry,
        platform: "tplink_deco",
        entity_id: id,
        unique_id: `${entry}_${key}`,
        translation_key: key,
      });
      states[id] = { state, attributes };
    };
    add("entry-a", "device_tracker.master_a", "tracker", "home", {
      device_type: "deco",
      master: true,
    });
    if (options.sensor)
      add(
        "entry-a",
        "sensor.renamed_result",
        "mesh_health_last_check",
        report.checked_at,
        report,
      );
    if (options.multiple) {
      add("entry-b", "device_tracker.master_b", "tracker", "home", {
        device_type: "deco",
        master: true,
      });
      add(
        "entry-b",
        "sensor.other_mesh",
        "mesh_health_last_check",
        report.checked_at,
        {
          ...report,
          nodes: [{ name: "Other mesh" }],
        },
      );
    }
    const fixture = {
      calls: [],
      next: options.running ? { status: "running" } : report,
    };
    const hass = {
      language: options.language ?? "nl",
      states,
      services: {
        tplink_deco: options.service === false ? {} : { check_mesh_health: {} },
      },
      connection: {
        async sendMessagePromise({ type }) {
          return type === "config/entity_registry/list" ? registry : {};
        },
      },
      async callService(...args) {
        fixture.calls.push(args);
        if (options.pending && fixture.calls.length === 1)
          await new Promise((resolve) => {
            fixture.finish = resolve;
          });
        if (fixture.next instanceof Error) throw fixture.next;
        return { response: fixture.next };
      },
    };
    globalThis.meshCheckFixture = { fixture, hass, report };
    element.setConfig({
      type: "custom:tplink-deco-mesh-card",
      mesh_health_check: options.enabled !== false,
      entry_id: options.entry,
    });
    element.hass = hass;
  }, options);
  await expect(card(page).locator(".node")).toHaveCount(1);
}

test("runs a single check in the selected mesh and renders measured and missing results", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await setup(page, {
    multiple: true,
    sensor: true,
    entry: "entry-a",
    pending: true,
  });
  const mesh = card(page);
  const diagnostics = mesh.locator(".diagnostics");
  await diagnostics.locator("summary").click();
  const panel = diagnostics.locator(".mesh-health-panel");
  const trigger = panel.getByRole("button", { name: "Mesh controleren" });
  await expect(panel).not.toContainText("Other mesh");
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-disabled", "true");
  await expect(panel.getByRole("status")).toHaveText(
    "Mesh wordt gecontroleerd…",
  );
  await trigger.press("Enter");
  const calls = await page.evaluate(
    () => globalThis.meshCheckFixture.fixture.calls,
  );
  expect(calls).toEqual([
    [
      "tplink_deco",
      "check_mesh_health",
      { config_entry_id: "entry-a" },
      undefined,
      false,
      true,
    ],
  ]);
  await page.evaluate(() => globalThis.meshCheckFixture.fixture.finish());
  await expect(panel).toContainText("1/4 Deco’s antwoorden");
  const row = (name) => panel.getByRole("row").filter({ hasText: name });
  await expect(row("Living Room")).toContainText("Hoofd-Deco");
  await expect(row("Living Room")).toContainText("2,4 ms");
  await expect(row("Hallway")).toContainText("2,4 GHz · 5 GHz");
  await expect(row("Hallway")).toContainText("0/5");
  await expect(row("Hallway")).toContainText("Geen antwoord");
  await expect(row("Hallway")).not.toContainText("Offline");
  await expect(row("Garage")).toContainText("Geen IP-adres");
  await expect(row("Study Room")).toContainText("Ping niet beschikbaar");
  const desktop = await panel.boundingBox();
  const api = await diagnostics.locator(".api-panel").boundingBox();
  expect(desktop.x).toBeGreaterThan(api.x + api.width);
  if (process.env.REVIEW_MESH_HEALTH === "1")
    await diagnostics.screenshot({ path: testInfo.outputPath("desktop.png") });
  await page.setViewportSize({ width: 360, height: 780 });
  await expect(mesh.locator("ha-card")).toHaveClass("frame compact");
  const mobile = await panel.boundingBox();
  const mobileApi = await diagnostics.locator(".api-panel").boundingBox();
  expect(mobile.y).toBeGreaterThan(mobileApi.y + mobileApi.height);
  expect(mobile.x + mobile.width).toBeLessThan(360);
  if (process.env.REVIEW_MESH_HEALTH === "1")
    await panel.screenshot({ path: testInfo.outputPath("mobile.png") });
});

for (const options of [
  { enabled: false, sensor: true },
  { service: false },
  { multiple: true, sensor: true },
]) {
  test(`hides the panel when unavailable or disabled ${JSON.stringify(options)}`, async ({
    page,
  }) => {
    await setup(page, options);
    await expect(card(page).locator(".mesh-health-panel")).toHaveCount(0);
  });
}

test("reads the renamed timestamp sensor without a service and localizes labels", async ({
  page,
}) => {
  await setup(page, { service: false, sensor: true, language: "fr" });
  const mesh = card(page);
  await mesh.locator(".diagnostics summary").click();
  const panel = mesh.locator(".mesh-health-panel");
  await expect(
    panel.getByRole("heading", { name: "Test du réseau maillé" }),
  ).toBeVisible();
  await expect(panel.getByRole("button")).toHaveCount(0);
  await expect(panel).toContainText("Dernier test");
  await expect(panel).toContainText("Aucune réponse");
});

test("handles a running response and failure, preserving the previous report", async ({
  page,
}) => {
  await setup(page, { sensor: true, running: true });
  const mesh = card(page);
  await mesh.locator(".diagnostics summary").click();
  const panel = mesh.locator(".mesh-health-panel");
  const trigger = panel.getByRole("button", { name: "Mesh controleren" });
  await trigger.click();
  await expect(panel.getByRole("status")).toHaveText(
    "Er loopt al een controle.",
  );
  await mesh.evaluate((element) => {
    const { fixture, hass, report } = globalThis.meshCheckFixture;
    fixture.next = new Error("Action failed");
    const updated = { ...report, nodes_responding: 2 };
    element.hass = {
      ...hass,
      states: {
        ...hass.states,
        "sensor.renamed_result": {
          state: "2026-12-09T12:01:00Z",
          attributes: updated,
        },
      },
    };
  });
  await expect(panel.getByRole("status")).toHaveCount(0);
  await expect(panel).toContainText("2/4 Deco’s antwoorden");
  await trigger.click();
  await expect(panel.getByRole("alert")).toHaveText(
    "De meshcontrole kon niet worden uitgevoerd.",
  );
  await expect(panel).toContainText("2/4 Deco’s antwoorden");
});
