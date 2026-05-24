import {
  App,
  ItemView,
  Modal,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
  TFile,
  WorkspaceLeaf,
  moment,
} from "obsidian";

// ─── Settings ─────────────────────────────────────────────────────────────────

interface TravelPlannerSettings {
  tripsFolder: string;
}

const DEFAULT_SETTINGS: TravelPlannerSettings = {
  tripsFolder: "Trips",
};

// ─── Types ────────────────────────────────────────────────────────────────────

type TravelType = "solo" | "couple" | "group" | "family";

interface TripEntry {
  destination: string;
  startDate: string;
  endDate: string;
  travelType: TravelType;
  status: "upcoming" | "current" | "past";
  folderPath: string;
  tripFile: TFile;
}

// ─── Sidebar View ─────────────────────────────────────────────────────────────

const TRAVEL_VIEW_TYPE = "travel-planner-sidebar";

class TravelSidebarView extends ItemView {
  plugin: TravelPlannerPlugin;

  constructor(leaf: WorkspaceLeaf, plugin: TravelPlannerPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType() { return TRAVEL_VIEW_TYPE; }
  getDisplayText() { return "Travel Planner"; }
  getIcon() { return "plane"; }

  async onOpen() { await this.render(); }

  async render() {
    const container = this.containerEl.children[1] as HTMLElement;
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
        cls: "travel-empty",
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

  renderTripList(container: HTMLElement, trips: TripEntry[]) {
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
        cls: "travel-trip-dates",
      });
      meta.createEl("span", {
        text: trip.status,
        cls: "travel-status-badge badge-" + trip.status,
      });
      meta.createEl("span", { text: trip.travelType, cls: "travel-type-badge" });
    }
  }

  async getTripEntries(): Promise<TripEntry[]> {
    const folder = this.plugin.settings.tripsFolder;
    const today = moment().format("YYYY-MM-DD");
    const files = this.app.vault.getMarkdownFiles().filter((f) =>
      f.path.startsWith(folder + "/")
    );
    const entries: TripEntry[] = [];

    for (const file of files) {
      const cache = this.app.metadataCache.getFileCache(file);
      const fm = cache?.frontmatter;
      if (!fm || fm.type !== "trip") continue;
      const start = fm.start_date ?? "";
      const end = fm.end_date ?? "";
      let status: "upcoming" | "current" | "past" = "upcoming";
      if (end && end < today) {
        status = "past";
      } else if (start && start <= today && (!end || end >= today)) {
        status = "current";
      }
      entries.push({
        destination: fm.destination ?? file.basename,
        startDate: start,
        endDate: end,
        travelType: fm.travel_type ?? "solo",
        status,
        folderPath: file.parent?.path ?? folder,
        tripFile: file,
      });
    }

    entries.sort((a, b) => {
      const order: Record<string, number> = { current: 0, upcoming: 1, past: 2 };
      if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
      return a.startDate.localeCompare(b.startDate);
    });
    return entries;
  }
}

// ─── New Trip Modal ───────────────────────────────────────────────────────────

function joinLines(lines: string[]): string {
  return lines.join("\n");
}

class NewTripModal extends Modal {
  plugin: TravelPlannerPlugin;
  private onCreated: () => Promise<void>;
  private destination = "";
  private startDate = "";
  private endDate = "";
  private travelType: TravelType = "solo";
  private notes = "";

  constructor(app: App, plugin: TravelPlannerPlugin, onCreated: () => Promise<void>) {
    super(app);
    this.plugin = plugin;
    this.onCreated = onCreated;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "New Trip" });

    new Setting(contentEl).setName("Destination").addText((t) => {
      t.setPlaceholder("e.g. Tokyo, Japan");
      t.onChange((v) => (this.destination = v.trim()));
    });

    new Setting(contentEl).setName("Start date").addText((t) => {
      const today = moment().format("YYYY-MM-DD");
      t.setPlaceholder("YYYY-MM-DD").setValue(today);
      this.startDate = today;
      t.onChange((v) => (this.startDate = v.trim()));
    });

    new Setting(contentEl).setName("End date").addText((t) => {
      t.setPlaceholder("YYYY-MM-DD");
      t.onChange((v) => (this.endDate = v.trim()));
    });

    new Setting(contentEl).setName("Travel type").addDropdown((dd) => {
      dd.addOption("solo", "Solo")
        .addOption("couple", "Couple")
        .addOption("group", "Group")
        .addOption("family", "Family");
      dd.setValue("solo").onChange((v) => (this.travelType = v as TravelType));
    });

    new Setting(contentEl).setName("Notes").addTextArea((ta) => {
      ta.setPlaceholder("Any initial notes about the trip...");
      ta.inputEl.rows = 4;
      ta.onChange((v) => (this.notes = v));
    });

    new Setting(contentEl).addButton((btn) => {
      btn.setButtonText("Create Trip").setCta().onClick(() => this.create());
    });
  }

  async create() {
    if (!this.destination) { new Notice("Destination is required."); return; }
    if (!this.startDate) { new Notice("Start date is required."); return; }

    const folder = this.plugin.settings.tripsFolder;
    const safeDest = this.destination.replace(/[\\/:*?"<>|]/g, "-");
    const tripFolder = folder + "/" + safeDest;

    await this.plugin.ensureFolder(folder);
    await this.plugin.ensureFolder(tripFolder);

    const tripNotePath = tripFolder + "/" + safeDest + ".md";

    const existing = this.app.vault.getAbstractFileByPath(tripNotePath);
    if (existing) {
      new Notice("Trip already exists.");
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
      "",
    ]);

    const itineraryContent = joinLines([
      "---",
      "type: itinerary",
      'trip: "[[' + safeDest + ']]"',
      "---",
      "",
      "# Itinerary - " + this.destination,
      "",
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
      "",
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
      "",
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
      "",
    ]);

    const tripFile = await this.app.vault.create(tripNotePath, tripContent);
    await this.app.vault.create(tripFolder + "/Itinerary.md", itineraryContent);
    await this.app.vault.create(tripFolder + "/Packing List.md", packingContent);
    await this.app.vault.create(tripFolder + "/Accommodation.md", accommodationContent);
    await this.app.vault.create(tripFolder + "/Budget.md", budgetContent);

    new Notice('Trip "' + this.destination + '" created with all sub-notes!');
    await this.app.workspace.openLinkText(tripFile.path, "", false);
    await this.onCreated();
    this.close();
  }

  onClose() { this.contentEl.empty(); }
}

// ─── Add Itinerary Day Modal ─────────────────────────────────────────────────

class AddItineraryDayModal extends Modal {
  plugin: TravelPlannerPlugin;
  private date = "";
  private morningNotes = "";
  private afternoonNotes = "";
  private eveningNotes = "";

  constructor(app: App, plugin: TravelPlannerPlugin) {
    super(app);
    this.plugin = plugin;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "Add Itinerary Day" });

    new Setting(contentEl).setName("Date").addText((t) => {
      const today = moment().format("YYYY-MM-DD");
      t.setPlaceholder("YYYY-MM-DD").setValue(today);
      this.date = today;
      t.onChange((v) => (this.date = v.trim()));
    });

    new Setting(contentEl).setName("Morning").addTextArea((ta) => {
      ta.setPlaceholder("Morning activities...");
      ta.inputEl.rows = 3;
      ta.onChange((v) => (this.morningNotes = v));
    });

    new Setting(contentEl).setName("Afternoon").addTextArea((ta) => {
      ta.setPlaceholder("Afternoon activities...");
      ta.inputEl.rows = 3;
      ta.onChange((v) => (this.afternoonNotes = v));
    });

    new Setting(contentEl).setName("Evening").addTextArea((ta) => {
      ta.setPlaceholder("Evening activities...");
      ta.inputEl.rows = 3;
      ta.onChange((v) => (this.eveningNotes = v));
    });

    new Setting(contentEl).addButton((btn) => {
      btn.setButtonText("Add Day").setCta().onClick(() => this.addDay());
    });
  }

  async addDay() {
    if (!this.date) { new Notice("Date is required."); return; }

    const activeFile = this.app.workspace.getActiveFile();
    let itineraryFile: TFile | null = null;

    if (activeFile) {
      if (activeFile.basename === "Itinerary") {
        itineraryFile = activeFile;
      } else if (activeFile.parent?.path) {
        const candidate = this.app.vault.getAbstractFileByPath(
          activeFile.parent.path + "/Itinerary.md"
        );
        if (candidate instanceof TFile) itineraryFile = candidate;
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
        new Notice("Multiple itineraries found. Open the correct Itinerary note first.");
        return;
      }
    }

    if (!itineraryFile) {
      new Notice("No Itinerary note found. Open a trip Itinerary first.");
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
      "",
    ]);

    const existing = await this.app.vault.read(itineraryFile);
    await this.app.vault.modify(itineraryFile, existing + dayEntry);
    new Notice("Day " + this.date + " added to itinerary.");
    await this.app.workspace.openLinkText(itineraryFile.path, "", false);
    this.close();
  }

  onClose() { this.contentEl.empty(); }
}

// ─── Settings Tab ─────────────────────────────────────────────────────────────

class TravelPlannerSettingTab extends PluginSettingTab {
  plugin: TravelPlannerPlugin;
  constructor(app: App, plugin: TravelPlannerPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "Travel Planner Settings" });
    new Setting(containerEl)
      .setName("Trips folder")
      .setDesc("Root folder for all trip notes.")
      .addText((t) => {
        t.setPlaceholder("Trips")
          .setValue(this.plugin.settings.tripsFolder)
          .onChange(async (v) => {
            this.plugin.settings.tripsFolder = v.trim() || "Trips";
            await this.plugin.saveSettings();
          });
      });
  }
}

// ─── Main Plugin ─────────────────────────────────────────────────────────────

export default class TravelPlannerPlugin extends Plugin {
  settings: TravelPlannerSettings = DEFAULT_SETTINGS;

  async onload() {
    await this.loadSettings();
    this.registerView(TRAVEL_VIEW_TYPE, (leaf) => new TravelSidebarView(leaf, this));

    this.addCommand({
      id: "open-travel-sidebar",
      name: "Open Trips sidebar",
      callback: () => this.activateSidebar(),
    });
    this.addCommand({
      id: "new-trip",
      name: "New Trip",
      callback: () =>
        new NewTripModal(this.app, this, async () => {
          await this.refreshSidebar();
        }).open(),
    });
    this.addCommand({
      id: "add-itinerary-day",
      name: "Add Itinerary Day",
      callback: () => new AddItineraryDayModal(this.app, this).open(),
    });

    this.addRibbonIcon("plane", "Travel Planner", () => this.activateSidebar());
    this.addSettingTab(new TravelPlannerSettingTab(this.app, this));
  }

  async activateSidebar() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(TRAVEL_VIEW_TYPE)[0];
    if (!leaf) {
      leaf = workspace.getRightLeaf(false) ?? workspace.getLeaf(true);
      await leaf.setViewState({ type: TRAVEL_VIEW_TYPE, active: true });
    }
    workspace.revealLeaf(leaf);
    await (leaf.view as TravelSidebarView).render();
  }

  async refreshSidebar() {
    for (const leaf of this.app.workspace.getLeavesOfType(TRAVEL_VIEW_TYPE)) {
      await (leaf.view as TravelSidebarView).render();
    }
  }

  async ensureFolder(path: string) {
    if (!this.app.vault.getAbstractFileByPath(path)) {
      await this.app.vault.createFolder(path);
    }
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }
  async saveSettings() { await this.saveData(this.settings); }
}
