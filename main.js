var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => TravelPlannerPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");
var DEFAULT_SETTINGS = {
  tripsFolder: "Trips"
};
var TRAVEL_VIEW_TYPE = "travel-planner-sidebar";
var TravelSidebarView = class extends import_obsidian.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
  }
  getViewType() {
    return TRAVEL_VIEW_TYPE;
  }
  getDisplayText() {
    return "Travel Planner";
  }
  getIcon() {
    return "plane";
  }
  async onOpen() {
    await this.render();
  }
  async render() {
    const container = this.containerEl.children[1];
    container.empty();
    container.addClass("travel-sidebar");
    const header = container.createEl("div", { cls: "travel-sidebar-header" });
    header.createEl("h4", { text: "Travel Planner" });
    const newTripBtn = header.createEl("button", { text: "+ New Trip", cls: "travel-new-btn" });
    newTripBtn.addEventListener("click", () => {
      new NewTripModal(this.app, this.plugin, async () => {
        await this.render();
      }).open();
    });
    const trips = await this.getTripEntries();
    if (trips.length === 0) {
      container.createEl("p", {
        text: "No trips found. Create your first trip!",
        cls: "travel-empty"
      });
      return;
    }
    const upcoming = trips.filter((t) => t.status === "upcoming");
    const current = trips.filter((t) => t.status === "current");
    const past = trips.filter((t) => t.status === "past");
    if (current.length > 0) {
      container.createEl("h5", { text: "Current", cls: "travel-group-title" });
      this.renderTripList(container, current);
    }
    if (upcoming.length > 0) {
      container.createEl("h5", { text: "Upcoming", cls: "travel-group-title" });
      this.renderTripList(container, upcoming);
    }
    if (past.length > 0) {
      container.createEl("h5", { text: "Past", cls: "travel-group-title" });
      this.renderTripList(container, past);
    }
  }
  renderTripList(container, trips) {
    const list = container.createEl("div", { cls: "travel-trip-list" });
    for (const trip of trips) {
      const item = list.createEl("div", { cls: "travel-trip-item status-" + trip.status });
      const nameEl = item.createEl("a", { text: trip.destination, cls: "travel-trip-name" });
      nameEl.addEventListener("click", () => {
        this.app.workspace.openLinkText(trip.tripFile.path, "", false);
      });
      const meta = item.createEl("div", { cls: "travel-trip-meta" });
      meta.createEl("span", {
        text: trip.startDate + " -> " + trip.endDate,
        cls: "travel-trip-dates"
      });
      meta.createEl("span", {
        text: trip.status,
        cls: "travel-status-badge badge-" + trip.status
      });
      meta.createEl("span", { text: trip.travelType, cls: "travel-type-badge" });
    }
  }
  async getTripEntries() {
    var _a, _b, _c, _d, _e, _f;
    const folder = this.plugin.settings.tripsFolder;
    const today = (0, import_obsidian.moment)().format("YYYY-MM-DD");
    const files = this.app.vault.getMarkdownFiles().filter(
      (f) => f.path.startsWith(folder + "/")
    );
    const entries = [];
    for (const file of files) {
      const cache = this.app.metadataCache.getFileCache(file);
      const fm = cache == null ? void 0 : cache.frontmatter;
      if (!fm || fm.type !== "trip")
        continue;
      const start = (_a = fm.start_date) != null ? _a : "";
      const end = (_b = fm.end_date) != null ? _b : "";
      let status = "upcoming";
      if (end && end < today) {
        status = "past";
      } else if (start && start <= today && (!end || end >= today)) {
        status = "current";
      }
      entries.push({
        destination: (_c = fm.destination) != null ? _c : file.basename,
        startDate: start,
        endDate: end,
        travelType: (_d = fm.travel_type) != null ? _d : "solo",
        status,
        folderPath: (_f = (_e = file.parent) == null ? void 0 : _e.path) != null ? _f : folder,
        tripFile: file
      });
    }
    entries.sort((a, b) => {
      const order = { current: 0, upcoming: 1, past: 2 };
      if (order[a.status] !== order[b.status])
        return order[a.status] - order[b.status];
      return a.startDate.localeCompare(b.startDate);
    });
    return entries;
  }
};
function joinLines(lines) {
  return lines.join("\n");
}
var NewTripModal = class extends import_obsidian.Modal {
  constructor(app, plugin, onCreated) {
    super(app);
    this.destination = "";
    this.startDate = "";
    this.endDate = "";
    this.travelType = "solo";
    this.notes = "";
    this.plugin = plugin;
    this.onCreated = onCreated;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "New Trip" });
    new import_obsidian.Setting(contentEl).setName("Destination").addText((t) => {
      t.setPlaceholder("e.g. Tokyo, Japan");
      t.onChange((v) => this.destination = v.trim());
    });
    new import_obsidian.Setting(contentEl).setName("Start date").addText((t) => {
      const today = (0, import_obsidian.moment)().format("YYYY-MM-DD");
      t.setPlaceholder("YYYY-MM-DD").setValue(today);
      this.startDate = today;
      t.onChange((v) => this.startDate = v.trim());
    });
    new import_obsidian.Setting(contentEl).setName("End date").addText((t) => {
      t.setPlaceholder("YYYY-MM-DD");
      t.onChange((v) => this.endDate = v.trim());
    });
    new import_obsidian.Setting(contentEl).setName("Travel type").addDropdown((dd) => {
      dd.addOption("solo", "Solo").addOption("couple", "Couple").addOption("group", "Group").addOption("family", "Family");
      dd.setValue("solo").onChange((v) => this.travelType = v);
    });
    new import_obsidian.Setting(contentEl).setName("Notes").addTextArea((ta) => {
      ta.setPlaceholder("Any initial notes about the trip...");
      ta.inputEl.rows = 4;
      ta.onChange((v) => this.notes = v);
    });
    new import_obsidian.Setting(contentEl).addButton((btn) => {
      btn.setButtonText("Create Trip").setCta().onClick(() => this.create());
    });
  }
  async create() {
    if (!this.destination) {
      new import_obsidian.Notice("Destination is required.");
      return;
    }
    if (!this.startDate) {
      new import_obsidian.Notice("Start date is required.");
      return;
    }
    const folder = this.plugin.settings.tripsFolder;
    const safeDest = this.destination.replace(/[\\/:*?"<>|]/g, "-");
    const tripFolder = folder + "/" + safeDest;
    await this.plugin.ensureFolder(folder);
    await this.plugin.ensureFolder(tripFolder);
    const tripNotePath = tripFolder + "/" + safeDest + ".md";
    const existing = this.app.vault.getAbstractFileByPath(tripNotePath);
    if (existing) {
      new import_obsidian.Notice("Trip already exists.");
      await this.app.workspace.openLinkText(tripNotePath, "", false);
      this.close();
      return;
    }
    const tripContent = joinLines([
      "---",
      "type: trip",
      'destination: "' + this.destination + '"',
      'start_date: "' + this.startDate + '"',
      'end_date: "' + this.endDate + '"',
      'travel_type: "' + this.travelType + '"',
      "---",
      "",
      "# " + this.destination,
      "",
      "> **Dates:** " + this.startDate + " to " + this.endDate,
      "> **Travel type:** " + this.travelType,
      "",
      "## Overview",
      "",
      this.notes || "_Add trip overview here._",
      "",
      "## Sub-notes",
      "",
      "- [[Itinerary]]",
      "- [[Packing List]]",
      "- [[Accommodation]]",
      "- [[Budget]]",
      ""
    ]);
    const itineraryContent = joinLines([
      "---",
      "type: itinerary",
      'trip: "[[' + safeDest + ']]"',
      "---",
      "",
      "# Itinerary - " + this.destination,
      ""
    ]);
    const packingContent = joinLines([
      "---",
      "type: packing-list",
      'trip: "[[' + safeDest + ']]"',
      "---",
      "",
      "# Packing List - " + this.destination,
      "",
      "## Documents",
      "- [ ] Passport / ID",
      "- [ ] Visa / travel authorisation",
      "- [ ] Travel insurance documents",
      "- [ ] Flight / transport tickets",
      "- [ ] Hotel confirmations",
      "- [ ] Emergency contacts list",
      "- [ ] Copies of important documents",
      "",
      "## Clothes",
      "- [ ] Underwear (x7)",
      "- [ ] Socks (x7)",
      "- [ ] T-shirts / tops",
      "- [ ] Trousers / jeans",
      "- [ ] Shorts",
      "- [ ] Smart outfit (if needed)",
      "- [ ] Sleepwear",
      "- [ ] Swimwear",
      "- [ ] Jacket / coat",
      "- [ ] Comfortable walking shoes",
      "- [ ] Sandals / flip-flops",
      "",
      "## Tech",
      "- [ ] Phone + charger",
      "- [ ] Laptop / tablet + charger",
      "- [ ] Power bank",
      "- [ ] Universal travel adapter",
      "- [ ] Earphones / headphones",
      "- [ ] Camera + memory cards",
      "",
      "## Toiletries",
      "- [ ] Toothbrush + toothpaste",
      "- [ ] Shampoo + conditioner",
      "- [ ] Body wash / soap",
      "- [ ] Deodorant",
      "- [ ] Sunscreen",
      "- [ ] Prescription medications",
      "- [ ] First aid kit",
      "",
      "## Misc",
      "- [ ] Travel pillow",
      "- [ ] Eye mask + earplugs",
      "- [ ] Reusable water bottle",
      "- [ ] Snacks for travel",
      "- [ ] Luggage locks",
      "- [ ] Local currency / travel card",
      ""
    ]);
    const accommodationContent = joinLines([
      "---",
      "type: accommodation",
      'trip: "[[' + safeDest + ']]"',
      "---",
      "",
      "# Accommodation - " + this.destination,
      "",
      "| Night | Property | Address | Confirmation | Check-in | Check-out |",
      "|-------|----------|---------|-------------|----------|-----------|",
      "| | | | | | |",
      "",
      "## Notes",
      ""
    ]);
    const budgetContent = joinLines([
      "---",
      "type: budget",
      'trip: "[[' + safeDest + ']]"',
      "---",
      "",
      "# Budget - " + this.destination,
      "",
      "## Planned Budget",
      "",
      "| Category | Budgeted | Actual | Notes |",
      "|----------|---------|--------|-------|",
      "| Flights | | | |",
      "| Accommodation | | | |",
      "| Transport (local) | | | |",
      "| Food & Drink | | | |",
      "| Activities | | | |",
      "| Shopping | | | |",
      "| Misc | | | |",
      "| **Total** | | | |",
      "",
      "## Expenses Log",
      "",
      "| Date | Description | Amount | Category |",
      "|------|-------------|--------|----------|",
      "| | | | |",
      ""
    ]);
    const tripFile = await this.app.vault.create(tripNotePath, tripContent);
    await this.app.vault.create(tripFolder + "/Itinerary.md", itineraryContent);
    await this.app.vault.create(tripFolder + "/Packing List.md", packingContent);
    await this.app.vault.create(tripFolder + "/Accommodation.md", accommodationContent);
    await this.app.vault.create(tripFolder + "/Budget.md", budgetContent);
    new import_obsidian.Notice('Trip "' + this.destination + '" created with all sub-notes!');
    await this.app.workspace.openLinkText(tripFile.path, "", false);
    await this.onCreated();
    this.close();
  }
  onClose() {
    this.contentEl.empty();
  }
};
var AddItineraryDayModal = class extends import_obsidian.Modal {
  constructor(app, plugin) {
    super(app);
    this.date = "";
    this.morningNotes = "";
    this.afternoonNotes = "";
    this.eveningNotes = "";
    this.plugin = plugin;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "Add Itinerary Day" });
    new import_obsidian.Setting(contentEl).setName("Date").addText((t) => {
      const today = (0, import_obsidian.moment)().format("YYYY-MM-DD");
      t.setPlaceholder("YYYY-MM-DD").setValue(today);
      this.date = today;
      t.onChange((v) => this.date = v.trim());
    });
    new import_obsidian.Setting(contentEl).setName("Morning").addTextArea((ta) => {
      ta.setPlaceholder("Morning activities...");
      ta.inputEl.rows = 3;
      ta.onChange((v) => this.morningNotes = v);
    });
    new import_obsidian.Setting(contentEl).setName("Afternoon").addTextArea((ta) => {
      ta.setPlaceholder("Afternoon activities...");
      ta.inputEl.rows = 3;
      ta.onChange((v) => this.afternoonNotes = v);
    });
    new import_obsidian.Setting(contentEl).setName("Evening").addTextArea((ta) => {
      ta.setPlaceholder("Evening activities...");
      ta.inputEl.rows = 3;
      ta.onChange((v) => this.eveningNotes = v);
    });
    new import_obsidian.Setting(contentEl).addButton((btn) => {
      btn.setButtonText("Add Day").setCta().onClick(() => this.addDay());
    });
  }
  async addDay() {
    var _a;
    if (!this.date) {
      new import_obsidian.Notice("Date is required.");
      return;
    }
    const activeFile = this.app.workspace.getActiveFile();
    let itineraryFile = null;
    if (activeFile) {
      if (activeFile.basename === "Itinerary") {
        itineraryFile = activeFile;
      } else if ((_a = activeFile.parent) == null ? void 0 : _a.path) {
        const candidate = this.app.vault.getAbstractFileByPath(
          activeFile.parent.path + "/Itinerary.md"
        );
        if (candidate instanceof import_obsidian.TFile)
          itineraryFile = candidate;
      }
    }
    if (!itineraryFile) {
      const folder = this.plugin.settings.tripsFolder;
      const files = this.app.vault.getMarkdownFiles().filter(
        (f) => f.basename === "Itinerary" && f.path.startsWith(folder)
      );
      if (files.length === 1) {
        itineraryFile = files[0];
      } else if (files.length > 1) {
        new import_obsidian.Notice("Multiple itineraries found. Open the correct Itinerary note first.");
        return;
      }
    }
    if (!itineraryFile) {
      new import_obsidian.Notice("No Itinerary note found. Open a trip Itinerary first.");
      return;
    }
    const dayEntry = joinLines([
      "",
      "## " + this.date,
      "",
      "### Morning",
      this.morningNotes || "_Nothing planned yet._",
      "",
      "### Afternoon",
      this.afternoonNotes || "_Nothing planned yet._",
      "",
      "### Evening",
      this.eveningNotes || "_Nothing planned yet._",
      ""
    ]);
    const existing = await this.app.vault.read(itineraryFile);
    await this.app.vault.modify(itineraryFile, existing + dayEntry);
    new import_obsidian.Notice("Day " + this.date + " added to itinerary.");
    await this.app.workspace.openLinkText(itineraryFile.path, "", false);
    this.close();
  }
  onClose() {
    this.contentEl.empty();
  }
};
var TravelPlannerSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "Travel Planner Settings" });
    new import_obsidian.Setting(containerEl).setName("Trips folder").setDesc("Root folder for all trip notes.").addText((t) => {
      t.setPlaceholder("Trips").setValue(this.plugin.settings.tripsFolder).onChange(async (v) => {
        this.plugin.settings.tripsFolder = v.trim() || "Trips";
        await this.plugin.saveSettings();
      });
    });
  }
};
var TravelPlannerPlugin = class extends import_obsidian.Plugin {
  constructor() {
    super(...arguments);
    this.settings = DEFAULT_SETTINGS;
  }
  async onload() {
    await this.loadSettings();
    this.registerView(TRAVEL_VIEW_TYPE, (leaf) => new TravelSidebarView(leaf, this));
    this.addCommand({
      id: "open-travel-sidebar",
      name: "Open Trips sidebar",
      callback: () => this.activateSidebar()
    });
    this.addCommand({
      id: "new-trip",
      name: "New Trip",
      callback: () => new NewTripModal(this.app, this, async () => {
        await this.refreshSidebar();
      }).open()
    });
    this.addCommand({
      id: "add-itinerary-day",
      name: "Add Itinerary Day",
      callback: () => new AddItineraryDayModal(this.app, this).open()
    });
    this.addRibbonIcon("plane", "Travel Planner", () => this.activateSidebar());
    this.addSettingTab(new TravelPlannerSettingTab(this.app, this));
  }
  async activateSidebar() {
    var _a;
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(TRAVEL_VIEW_TYPE)[0];
    if (!leaf) {
      leaf = (_a = workspace.getRightLeaf(false)) != null ? _a : workspace.getLeaf(true);
      await leaf.setViewState({ type: TRAVEL_VIEW_TYPE, active: true });
    }
    workspace.revealLeaf(leaf);
    await leaf.view.render();
  }
  async refreshSidebar() {
    for (const leaf of this.app.workspace.getLeavesOfType(TRAVEL_VIEW_TYPE)) {
      await leaf.view.render();
    }
  }
  async ensureFolder(path) {
    if (!this.app.vault.getAbstractFileByPath(path)) {
      await this.app.vault.createFolder(path);
    }
  }
  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
};
