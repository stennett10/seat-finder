import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export class ScanStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.scans = new Map();
    this.load();
  }

  load() {
    try {
      const saved = JSON.parse(fs.readFileSync(this.filePath, "utf8"));
      for (const scan of saved) this.scans.set(scan.id, scan);
    } catch (error) {
      if (error.code !== "ENOENT") console.warn("Could not load scan history:", error.message);
    }
  }

  persist() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify([...this.scans.values()], null, 2));
  }

  create(request) {
    const id = `scan-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
    const scan = {
      id,
      status: "queued",
      progress: 0,
      createdAt: new Date().toISOString(),
      ...request,
    };
    this.scans.set(id, scan);
    this.persist();
    return scan;
  }

  get(id) {
    return this.scans.get(id);
  }

  update(id, patch) {
    const scan = this.scans.get(id);
    if (!scan) return undefined;
    const updated = { ...scan, ...patch, updatedAt: new Date().toISOString() };
    this.scans.set(id, updated);
    this.persist();
    return updated;
  }

  list() {
    return [...this.scans.values()].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }
}
