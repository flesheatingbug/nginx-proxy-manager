import fs from "node:fs";
import https from "node:https";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import { ProxyAgent } from "proxy-agent";
import { geoip as logger } from "../logger.js";
import internalNginx from "./nginx.js";

// Free, monthly and needs no account. Licensed CC BY 4.0, credited in the UI.
const DOWNLOAD_URL = "https://download.db-ip.com/free/dbip-country-lite";
const DATA_DIR = "/data/geoip";
const DB_FILE = `${DATA_DIR}/country.mmdb`;
const RELEASE_FILE = `${DATA_DIR}/release`;
const NGINX_CONF = "/etc/nginx/conf.d/include/geo-block-country.conf";
const REQUEST_TIMEOUT = 60 * 1000;

// Every MaxMind format database has this marker near its end
const MMDB_MARKER = Buffer.from("\xab\xcd\xefMaxMind.com", "latin1");
const MMDB_MARKER_RANGE = 128 * 1024;

/**
 * The releases to try, newest first. This month's may not be out yet in its first days.
 *
 * @param   {Date} date
 * @returns {Array<String>} e.g. ["2027-01", "2026-12"]
 */
export const releaseCandidates = (date) =>
	[0, 1].map((monthsAgo) =>
		new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - monthsAgo, 1)).toISOString().slice(0, 7),
	);

/**
 * @param   {String} filename
 * @returns {Boolean}
 */
export const isCountryDatabase = (filename) => {
	const content = fs.readFileSync(filename);
	return content.subarray(-MMDB_MARKER_RANGE).includes(MMDB_MARKER);
};

const internalGeoip = {
	interval_timeout: 1000 * 60 * 60, // 1 hour, so a failed download is soon retried
	interval: null,
	processing: false,

	initTimer: () => {
		logger.info("Country Database Renewal Timer initialized");
		internalGeoip.interval = setInterval(internalGeoip.fetch, internalGeoip.interval_timeout);
	},

	/**
	 * @returns {String|null} the installed release
	 */
	installedRelease: () => {
		if (!fs.existsSync(DB_FILE) || !fs.existsSync(RELEASE_FILE)) {
			return null;
		}
		return fs.readFileSync(RELEASE_FILE, { encoding: "utf8" }).trim();
	},

	/**
	 * @param   {String} release
	 * @param   {String} filename
	 * @returns {Promise<Boolean>} false when the release doesn't exist
	 */
	download: async (release, filename) => {
		const url = `${DOWNLOAD_URL}-${release}.mmdb.gz`;
		logger.info(`Fetching ${url}`);
		const res = await new Promise((resolve, reject) => {
			const req = https.get(url, { agent: new ProxyAgent(), timeout: REQUEST_TIMEOUT }, resolve);
			req.on("timeout", () => req.destroy(new Error(`Timed out fetching ${url}`)));
			req.on("error", reject);
		});
		if (res.statusCode === 404) {
			res.resume();
			return false;
		}
		if (res.statusCode !== 200) {
			res.resume();
			throw new Error(`${url} returned HTTP ${res.statusCode}`);
		}
		await pipeline(res, createGunzip(), fs.createWriteStream(filename));
		return true;
	},

	/**
	 * Puts a downloaded database in place, and goes back to the previous state if nginx rejects it.
	 *
	 * @param {String} filename
	 * @param {String} release
	 */
	install: async (filename, release) => {
		if (!isCountryDatabase(filename)) {
			throw new Error("The downloaded file is not a country database");
		}
		const backup = `${DB_FILE}.old`;
		const previousConf = fs.readFileSync(NGINX_CONF);
		const hadDatabase = fs.existsSync(DB_FILE);
		if (hadDatabase) {
			fs.renameSync(DB_FILE, backup);
		}
		try {
			fs.renameSync(filename, DB_FILE);
			fs.copyFileSync(`${NGINX_CONF}.enabled`, NGINX_CONF);
			await internalNginx.reload();
		} catch (err) {
			fs.rmSync(DB_FILE, { force: true });
			if (hadDatabase) {
				fs.renameSync(backup, DB_FILE);
			}
			fs.writeFileSync(NGINX_CONF, previousConf);
			throw err;
		}
		fs.rmSync(backup, { force: true });
		fs.writeFileSync(RELEASE_FILE, release);
		logger.success(`Country database ${release} installed`);
	},

	/**
	 * Triggered at startup and then hourly. Makes no requests once the current release is installed.
	 * Never rejects: hosts keep working with the database they have.
	 *
	 * @returns {Promise}
	 */
	fetch: async () => {
		if (internalGeoip.processing) {
			return;
		}
		internalGeoip.processing = true;
		const tempFile = `${DB_FILE}.download`;
		try {
			fs.mkdirSync(DATA_DIR, { recursive: true });
			const installed = internalGeoip.installedRelease();
			for (const release of releaseCandidates(new Date())) {
				if (release === installed) {
					return;
				}
				if (await internalGeoip.download(release, tempFile)) {
					await internalGeoip.install(tempFile, release);
					return;
				}
			}
			logger.warn("No country database release was found");
		} catch (err) {
			logger.error(`Could not update the country database: ${err.message}`);
		} finally {
			fs.rmSync(tempFile, { force: true });
			internalGeoip.processing = false;
		}
	},
};

export default internalGeoip;
