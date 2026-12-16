import { expect, test } from "@playwright/test";

const card = (page) => page.locator("tplink-deco-mesh-card");
const node = (page, name) =>
  card(page).locator(".node").filter({ hasText: name });

async function setup(page, options = {}) {
  await page.clock.install({ time: new Date("2026-12-16T22:29:45Z") });
  await page.goto("/demo/");
  await expect(card(page).locator(".node")).toHaveCount(4);
  await card(page).evaluate((element, options) => {
    const registry = [];
    const states = {};
    function add(id, entry, device, state, attributes, translationKey) {
      registry.push({
        entity_id: id,
        config_entry_id: entry,
        device_id: device,
        platform: "tplink_deco",
        translation_key: translationKey,
        unique_id: id,
      });
      states[id] = { state, attributes };
    }
    function addNode(entry, device, name, master, entity, ledMode, ledAttrs) {
      add(`device_tracker.${device}`, entry, device, "home", {
        device_type: "deco",
        friendly_name: name,
        master,
      });
      if (entity) add(entity, entry, device, ledMode, ledAttrs, "led_mode");
    }
    const mainSchedule = { off_from: "23:30", off_until: "06:00" };
    addNode(
      "alpha",
      "device_main",
      "Main",
      true,
      "sensor.rand_main",
      "scheduled_off",
      {
        ...mainSchedule,
        can_control: options.mainCanControl === true,
      },
    );
    addNode(
      "alpha",
      "device_one",
      "Study",
      false,
      "sensor.renamed_by_user",
      "always_off",
      {
        can_control: options.canControl ?? true,
      },
    );
    addNode(
      "alpha",
      "device_two",
      "Garage",
      false,
      "sensor.rand_follow",
      "follows_main",
      {
        main_mode: "scheduled_off",
        can_control: true,
      },
    );
    addNode("alpha", "device_old", "Legacy", false);
    addNode(
      "alpha",
      "device_partial",
      "Partial",
      false,
      "sensor.partial",
      "scheduled_off",
      {
        off_from: "23:30",
      },
    );
    if (options.multiple) {
      addNode(
        "beta",
        "device_beta",
        "Study",
        false,
        "sensor.rand_beta",
        "always_on",
        {
          can_control: true,
        },
      );
    }
    add(
      "sensor.fake_led_mode",
      "alpha",
      "device_old",
      "always_on",
      {},
      "unrelated",
    );
    const calls = [];
    const hass = {
      language: options.language || "en",
      config: { time_zone: "Europe/Amsterdam" },
      user: { id: "local-user", is_admin: options.admin !== false },
      states,
      services: {
        tplink_deco: options.noServices
          ? {}
          : { set_deco_led: {}, set_deco_led_schedule: {} },
      },
      connection: {
        async sendMessagePromise(request) {
          if (request.type === "config/entity_registry/list") return registry;
          throw new Error("Unsupported request");
        },
      },
      async callService(domain, service, payload) {
        calls.push({ domain, service, payload });
        if (options.failure) throw new Error("Deco rejected the setting");
      },
    };
    globalThis.ledFixture = { calls, hass };
    element.setConfig({
      type: "custom:tplink-deco-mesh-card",
      entry_id: options.entry,
    });
    element.hass = hass;
  }, options);
  await expect(node(page, "Garage").locator(".node-led")).toHaveCount(
    options.entry === "beta" ? 0 : 1,
  );
}

test("shows scheduled and inherited LED states at local time, including midnight and missing data", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page, { language: "nl" });
  await expect(node(page, "Main").locator(".node-led")).toHaveAttribute(
    "aria-label",
    "Led aan",
  );
  await expect(node(page, "Study").locator(".node-led")).toHaveAttribute(
    "aria-label",
    "Led uit",
  );
  await expect(node(page, "Legacy").locator(".node-led")).toHaveCount(0);
  await expect(node(page, "Partial").locator(".node-led")).toHaveAttribute(
    "aria-label",
    "Ledstatus onbekend",
  );
  await node(page, "Garage").click();
  await expect(card(page).locator(".led-details")).toContainText(
    "Volgt hoofd-Deco · Gepland uit",
  );
  await expect(card(page).locator(".led-schedule")).toHaveText("23:30 – 06:00");
  await expect(
    card(page).getByRole("button", { name: "Led wijzigen" }),
  ).toHaveCount(0);
  await page.clock.setSystemTime(new Date("2026-12-16T22:30:10Z"));
  await page.clock.runFor(10_001);
  await expect(node(page, "Garage").locator(".node-led")).toHaveAttribute(
    "aria-label",
    "Led uit",
  );
  await page.clock.setSystemTime(new Date("2026-12-17T00:00:10Z"));
  await page.clock.runFor(10_001);
  await expect(node(page, "Main").locator(".node-led")).toHaveAttribute(
    "aria-label",
    "Led uit",
  );
  await page.clock.setSystemTime(new Date("2026-12-17T05:00:10Z"));
  await page.clock.runFor(10_001);
  await expect(node(page, "Garage").locator(".node-led")).toHaveAttribute(
    "aria-label",
    "Led aan",
  );
});

test("confirms LED writes for the registry device and waits for updated sensor data", async ({
  page,
}) => {
  await setup(page, { multiple: true, entry: "alpha" });
  await node(page, "Main").click();
  await expect(
    card(page).getByRole("button", { name: "Change LED" }),
  ).toHaveCount(0);
  await node(page, "Study").click();
  const opener = card(page).getByRole("button", { name: "Change LED" });
  const dialog = card(page).getByRole("dialog");
  await opener.click();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  await opener.click();
  await dialog.getByRole("combobox").selectOption("scheduled_off");
  await dialog.getByRole("button", { name: "Confirm change" }).click();
  await expect(dialog.locator('input[name="from"]:invalid')).toHaveCount(1);
  await dialog.getByLabel("Off from").fill("23:00");
  await dialog.getByLabel("Off until").fill("06:30");
  expect(await page.evaluate(() => globalThis.ledFixture.calls)).toEqual([]);
  await dialog.getByRole("button", { name: "Confirm change" }).click();
  await expect(dialog.getByRole("status")).toContainText("Request sent.");
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(card(page).locator(".led-details")).toContainText("Always off");
  await opener.click();
  await dialog.getByRole("combobox").selectOption("always_on");
  await dialog.getByRole("button", { name: "Confirm change" }).click();
  await dialog.getByRole("button", { name: "Close" }).click();
  expect(await page.evaluate(() => globalThis.ledFixture.calls)).toEqual([
    {
      domain: "tplink_deco",
      service: "set_deco_led_schedule",
      payload: {
        device_id: "device_one",
        off_from: "23:00",
        off_until: "06:30",
        confirm: true,
      },
    },
    {
      domain: "tplink_deco",
      service: "set_deco_led",
      payload: { device_id: "device_one", mode: "always_on", confirm: true },
    },
  ]);
  await card(page).evaluate((element) => {
    const { hass } = globalThis.ledFixture;
    hass.states["sensor.renamed_by_user"].state = "always_on";
    element.hass = { ...hass };
  });
  await expect(card(page).locator(".led-details")).toContainText("Always on");
});

test("keeps LED controls hidden without an admin, flag, service, or explicit mesh", async ({
  page,
}) => {
  for (const options of [
    { admin: false },
    { canControl: "true" },
    { noServices: true },
    { multiple: true },
  ]) {
    await setup(page, options);
    await node(page, "Study").click();
    await expect(card(page).locator(".led-details")).toContainText(
      "Always off",
    );
    await expect(
      card(page).getByRole("button", { name: "Change LED" }),
    ).toHaveCount(0);
  }
});

test("reports a failed write and rechecks the flag before retry", async ({
  page,
}) => {
  await setup(page, { failure: true });
  await node(page, "Study").click();
  await card(page).getByRole("button", { name: "Change LED" }).click();
  const dialog = card(page).getByRole("dialog");
  await dialog.getByRole("combobox").selectOption("always_on");
  await dialog.getByRole("button", { name: "Confirm change" }).click();
  await expect(dialog.getByRole("alert")).toContainText(
    "Deco rejected the setting",
  );
  await card(page).evaluate((element) => {
    const { hass } = globalThis.ledFixture;
    hass.states["sensor.renamed_by_user"].attributes.can_control = false;
    element.hass = { ...hass };
  });
  await dialog.getByRole("button", { name: "Confirm change" }).click();
  await expect(dialog.getByRole("alert")).toContainText("no longer available");
  expect(await page.evaluate(() => globalThis.ledFixture.calls.length)).toBe(1);
});

test("offers main Deco controls when the integration explicitly enables them", async ({
  page,
}) => {
  await setup(page, { mainCanControl: true });
  await node(page, "Main").click();
  await card(page).getByRole("button", { name: "Change LED" }).click();
  const dialog = card(page).getByRole("dialog");
  await expect(dialog).toContainText(
    "Decos that follow the main Deco will use this setting too.",
  );
  await dialog.getByRole("combobox").selectOption("always_off");
  await dialog.getByRole("button", { name: "Confirm change" }).click();
  await expect(dialog.getByRole("status")).toContainText("Request sent.");
  expect(await page.evaluate(() => globalThis.ledFixture.calls)).toEqual([
    {
      domain: "tplink_deco",
      service: "set_deco_led",
      payload: { device_id: "device_main", mode: "always_off", confirm: true },
    },
  ]);
});

for (const [language, button, scheduled, confirm] of [
  ["de", "LED ändern", "Nach Zeitplan aus", "Änderung bestätigen"],
  [
    "fr",
    "Modifier la LED",
    "Extinction programmée",
    "Confirmer la modification",
  ],
]) {
  test(`localizes the LED dialog in ${language}`, async ({ page }) => {
    await setup(page, { language });
    await node(page, "Study").click();
    await card(page).getByRole("button", { name: button }).click();
    const dialog = card(page).getByRole("dialog");
    await expect(dialog.getByRole("option", { name: scheduled })).toHaveCount(
      1,
    );
    await expect(dialog.getByRole("button", { name: confirm })).toBeVisible();
  });
}
