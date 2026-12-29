import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assertSettingFields } from "../internal/setting.js";
import { effectiveGeoBlock } from "../lib/geo-block.js";

const universal = (value, enforce = false) => ({ value, meta: { countries: ["IE"], enforce } });
const own = { geo_mode: "block", geo_countries: ["CN"] };
const ireland = { geo_mode: "allow", geo_countries: ["IE"] };

describe("effectiveGeoBlock", () => {
	it("uses the universal rule for hosts without their own", () => {
		assert.deepEqual(
			effectiveGeoBlock({ geo_mode: "default", geo_countries: ["CN"] }, universal("allow")),
			ireland,
		);
	});

	it("lets a host's own rule win, including no restriction", () => {
		assert.deepEqual(effectiveGeoBlock(own, universal("allow")), own);
		assert.equal(effectiveGeoBlock({ geo_mode: "off" }, universal("allow")).geo_mode, "off");
	});

	it("overrides every host when enforced", () => {
		assert.deepEqual(effectiveGeoBlock(own, universal("allow", true)), ireland);
		assert.deepEqual(effectiveGeoBlock({ geo_mode: "off" }, universal("allow", true)), ireland);
	});

	it("doesn't switch hosts' own rules off when the universal one is off", () => {
		assert.deepEqual(effectiveGeoBlock(own, universal("off", true)), own);
	});

	it("is off without a setting", () => {
		assert.equal(effectiveGeoBlock({ geo_mode: "default" }).geo_mode, "off");
	});
});

describe("setting fields", () => {
	it("keeps each setting to its own values", () => {
		assertSettingFields({ id: "geo-block", value: "allow", meta: { countries: ["IE"], enforce: true } });
		assertSettingFields({ id: "default-site", value: "html", meta: { html: "x" } });
		assert.throws(() => assertSettingFields({ id: "geo-block", value: "html" }));
		assert.throws(() => assertSettingFields({ id: "default-site", value: "allow" }));
		assert.throws(() => assertSettingFields({ id: "geo-block", meta: { html: "x" } }));
	});
});
