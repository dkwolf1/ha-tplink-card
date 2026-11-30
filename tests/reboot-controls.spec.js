import { expect, test } from "@playwright/test";

const card = (page) => page.locator("tplink-deco-mesh-card");
const calls = (page) => page.evaluate(() => globalThis.rebootFixture.calls);

async function setup(page, options = {}) {
  await page.goto("/demo/");
  await expect(card(page).locator(".node")).toHaveCount(4);
  await card(page).evaluate((element, options) => {
    const registry = [];
    const states = {};
    const add = (
      entry,
      device,
      id,
      unique,
      state,
      attributes,
      disabled_by,
      translation_key,
    ) => {
      registry.push({
        entity_id: id,
        platform: "tplink_deco",
        config_entry_id: entry,
        unique_id: unique,
        device_id: device,
        disabled_by,
        translation_key,
      });
      states[id] = { state, attributes };
    };
    const addMesh = (entry, prefix) => {
      const names = options.registryChanges
        ? ["Living Room", "Hallway", "Study Room", "Garage"]
        : ["Living Room", "Hallway"];
      for (const [index, name] of names.entries()) {
        const device = `${entry}-device-${index}`;
        const mac = `02:00:00:00:${prefix}:0${index}`;
        add(entry, device, `device_tracker.${entry}_${index}`, mac, "home", {
          device_type: "deco",
          friendly_name: name,
          master: index === 0,
        });
        add(
          entry,
          device,
          `button.${entry}_${index}_restart`,
          `device-action-${entry}-${index}`,
          index === 1 && options.unavailable ? "unavailable" : "unknown",
          {},
          index === 1 && options.disabled ? "integration" : null,
          "reboot_deco",
        );
        if (index === 0)
          add(
            entry,
            device,
            `button.${entry}_unrelated`,
            `${mac}_reboot`,
            "unknown",
            {},
            null,
            "refresh_status",
          );
      }
      add(
        entry,
        `${entry}-device-0`,
        `button.${entry}_restart_mesh`,
        `action-for-${entry}`,
        "unknown",
        {},
        null,
        "reboot_mesh",
      );
    };
    addMesh("mesh_a", "A0");
    if (options.multiple) addMesh("mesh_b", "B0");

    const fixture = {
      calls: [],
      failure: options.failure,
      armed: null,
      garageMissing: options.registryChanges,
    };
    const hass = {
      states,
      language: "en",
      user: { id: "test-admin", is_admin: options.admin !== false },
      services: { button: { press: {} } },
      connection: {
        async subscribeEvents(callback, event) {
          if (event !== "entity_registry_updated")
            throw new Error("Unsupported event");
          fixture.registryUpdated = callback;
          return () => {};
        },
        async sendMessagePromise(request) {
          if (request.type === "config/entity_registry/list")
            return registry
              .filter(
                (row) =>
                  !fixture.garageMissing ||
                  row.entity_id !== "device_tracker.mesh_a_3",
              )
              .map((row) => ({
                ...row,
                disabled_by:
                  fixture.hallwayEnabled &&
                  row.entity_id === "button.mesh_a_1_restart"
                    ? null
                    : row.disabled_by,
              }));
          if (request.type !== "call_service")
            throw new Error("Unsupported request");
          fixture.calls.push(request);
          const id = request.target.entity_id;
          if (options.unavailableOnPress) {
            element.hass = {
              ...hass,
              states: {
                ...states,
                [id]: { ...states[id], state: "unavailable" },
              },
            };
            throw {
              translation_domain: "tplink_deco",
              translation_key: "reboot_unavailable",
            };
          }
          if (fixture.failure) throw new Error("Fixture failure");
          if (fixture.armed !== id) {
            fixture.armed = id;
            throw {
              translation_domain: "tplink_deco",
              translation_key: "reboot_press_again",
            };
          }
          fixture.armed = null;
        },
      },
    };
    globalThis.rebootFixture = fixture;
    element.setConfig({
      type: "custom:tplink-deco-mesh-card",
      entry_id: options.select,
    });
    element.hass = hass;
  }, options);
  await expect(card(page).locator(".node")).toHaveCount(
    options.registryChanges ? 3 : 2,
  );
}

function answerPrompt(page, accept) {
  return page.waitForEvent("dialog").then(async (dialog) => {
    const text = dialog.message();
    await (accept ? dialog.accept() : dialog.dismiss());
    return text;
  });
}

test("restarts one Deco or the whole selected mesh only after separate confirmations", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page, { multiple: true, select: "mesh_b" });
  const mesh = card(page);
  await mesh.getByRole("button", { name: "Details for Hallway" }).click();
  const details = mesh.locator(".detail-panel");
  const restart = details.getByRole("button", { name: "Restart Hallway…" });
  const close = details.getByRole("button", { name: "Close details" });
  await expect(restart.locator("ha-icon")).toHaveAttribute(
    "icon",
    "mdi:restart",
  );
  expect((await restart.boundingBox()).width).toBe(
    (await close.boundingBox()).width,
  );
  let prompt = answerPrompt(page, false);
  await restart.click();
  expect(await prompt).toContain("Restart Hallway?");
  expect(await calls(page)).toEqual([]);

  prompt = answerPrompt(page, true);
  await restart.press("Enter");
  await prompt;
  const confirm = details.getByRole("button", { name: "Confirm restart" });
  await expect(confirm).toBeFocused();
  await expect(confirm.locator("ha-icon")).toHaveAttribute("icon", "mdi:check");
  await expect(details.getByRole("status")).toContainText("30 seconds");
  expect(await calls(page)).toEqual([
    {
      type: "call_service",
      domain: "button",
      service: "press",
      target: { entity_id: "button.mesh_b_1_restart" },
    },
  ]);
  await confirm.click();
  await expect(details.getByRole("status")).toHaveText("Restart command sent.");

  const manage = mesh.getByRole("button", { name: "Manage" });
  await manage.click();
  await expect(manage).toHaveAttribute("aria-expanded", "true");
  const management = mesh.locator("#mesh-management");
  prompt = answerPrompt(page, true);
  await management.getByRole("button", { name: "Restart the mesh…" }).click();
  expect(await prompt).toContain(
    "Wi-Fi and internet may briefly be unavailable.",
  );
  await expect(management.getByRole("status")).toContainText("30 seconds");
  expect(await calls(page)).toHaveLength(3);
  await management.getByRole("button", { name: "Confirm restart" }).click();
  await expect(management.getByRole("status")).toHaveText(
    "Restart command sent.",
  );
  expect((await calls(page)).map(({ target }) => target.entity_id)).toEqual([
    "button.mesh_b_1_restart",
    "button.mesh_b_1_restart",
    "button.mesh_b_restart_mesh",
    "button.mesh_b_restart_mesh",
  ]);
});

test("hides restart actions when permissions, mesh selection or button availability are missing", async ({
  page,
}) => {
  for (const options of [
    { admin: false },
    { multiple: true },
    { disabled: true },
    { unavailable: true },
  ]) {
    await setup(page, options);
    const mesh = card(page);
    if (options.admin === false || options.multiple)
      await expect(mesh.getByRole("button", { name: "Manage" })).toHaveCount(0);
    await mesh.getByRole("button", { name: "Details for Hallway" }).click();
    await expect(
      mesh.getByRole("button", { name: "Restart Hallway…" }),
    ).toHaveCount(0);
    expect(await calls(page)).toEqual([]);
  }
});

test("refreshes discovery when Garage is registered and Hallway's restart entity is enabled", async ({
  page,
}) => {
  await setup(page, { registryChanges: true, disabled: true });
  const mesh = card(page);
  await mesh.getByRole("button", { name: "Details for Hallway" }).click();
  await expect(
    mesh.getByRole("button", { name: "Restart Hallway…" }),
  ).toHaveCount(0);
  await page.evaluate(() => {
    const fixture = globalThis.rebootFixture;
    fixture.garageMissing = false;
    fixture.hallwayEnabled = true;
    fixture.registryUpdated({ data: { entity_id: "device_tracker.mesh_a_3" } });
    fixture.registryUpdated({ data: { entity_id: "button.mesh_a_1_restart" } });
  });
  await expect(mesh.locator(".node")).toHaveCount(4);
  await expect(
    mesh.getByRole("button", { name: "Restart Hallway…" }),
  ).toBeVisible();
  await mesh.getByRole("button", { name: "Details for Garage" }).click();
  const prompt = answerPrompt(page, true);
  await mesh.getByRole("button", { name: "Restart Garage…" }).click();
  expect(await prompt).toContain("Restart Garage?");
  await expect(
    mesh.getByRole("button", { name: "Confirm restart" }),
  ).toBeVisible();
  expect((await calls(page)).map(({ target }) => target.entity_id)).toEqual([
    "button.mesh_a_3_restart",
  ]);
});

test("shows reboot errors and expires confirmation without pressing again", async ({
  page,
}) => {
  await page.clock.install();
  await setup(page, { failure: true });
  const mesh = card(page);
  await mesh.getByRole("button", { name: "Details for Hallway" }).click();
  const details = mesh.locator(".detail-panel");
  const restart = details.getByRole("button", { name: "Restart Hallway…" });
  let prompt = answerPrompt(page, true);
  await restart.click();
  await prompt;
  await expect(details.getByRole("alert")).toContainText("Fixture failure");
  await page.evaluate(() => {
    globalThis.rebootFixture.failure = false;
  });

  prompt = answerPrompt(page, true);
  await restart.click();
  await prompt;
  await expect(
    details.getByRole("button", { name: "Confirm restart" }),
  ).toBeVisible();
  await page.clock.fastForward(31_000);
  await expect(details.getByRole("status")).toContainText(
    "The confirmation expired.",
  );
  await expect(
    details.getByRole("button", { name: "Confirm restart" }),
  ).toHaveCount(0);
  expect(await calls(page)).toHaveLength(2);
});

test("keeps the restart error visible when the button becomes unavailable", async ({
  page,
}) => {
  await setup(page, { unavailableOnPress: true });
  const mesh = card(page);
  await mesh.getByRole("button", { name: "Details for Hallway" }).click();
  const details = mesh.locator(".detail-panel");
  const restart = details.getByRole("button", { name: "Restart Hallway…" });
  const prompt = answerPrompt(page, true);
  await restart.click();
  await prompt;
  await expect(restart).toHaveCount(0);
  await expect(details.getByRole("alert")).toHaveText(
    "The restart button is unavailable.",
  );
  expect(await calls(page)).toHaveLength(1);
});
