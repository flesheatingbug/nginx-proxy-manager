import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { isCountryDatabase, releaseCandidates } from "../internal/geoip.js";

describe("country database releases", () => {
	it("tries this month, then last month", () => {
		assert.deepEqual(releaseCandidates(new Date("2026-12-29T12:00:00Z")), ["2026-12", "2026-11"]);
	});

	it("crosses the year, and isn't confused by short months", () => {
		assert.deepEqual(releaseCandidates(new Date("2027-01-01T00:00:00Z")), ["2027-01", "2026-12"]);
		assert.deepEqual(releaseCandidates(new Date("2027-03-31T23:59:59Z")), ["2027-03", "2027-02"]);
	});
});

describe("country database check", () => {
	it("only accepts files in the MaxMind format", () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "geoip-"));
		const good = path.join(dir, "good");
		const bad = path.join(dir, "bad");
		fs.writeFileSync(
			good,
			Buffer.concat([Buffer.alloc(500000), Buffer.from("\xab\xcd\xefMaxMind.com", "latin1"), Buffer.alloc(200)]),
		);
		fs.writeFileSync(bad, "<html>Not found</html>");
		assert.equal(isCountryDatabase(good), true);
		assert.equal(isCountryDatabase(bad), false);
		fs.rmSync(dir, { recursive: true });
	});
});
