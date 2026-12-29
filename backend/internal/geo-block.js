import fs from "node:fs";
import { nginx as logger } from "../logger.js";
import proxyHostModel from "../models/proxy_host.js";
import internalNginx from "./nginx.js";

const internalGeoBlock = {
	/**
	 * Rewrites the config of every live proxy host, for when the universal rule has changed.
	 * If nginx doesn't accept the result, all of them go back to what they were.
	 *
	 * @returns {Promise}
	 */
	regenerateHosts: async () => {
		const rows = await proxyHostModel
			.query()
			.where("is_deleted", 0)
			.andWhere("enabled", 1)
			.allowGraph(proxyHostModel.defaultAllowGraph)
			.withGraphFetched("[certificate, access_list.[clients,items]]");

		// A host without a config file failed its nginx test earlier. Writing it again would
		// break nginx for all the others; it picks up the rule when it is next saved.
		const live = rows
			.map((host) => ({ host, file: internalNginx.getConfigName("proxy_host", host.id) }))
			.filter(({ file }) => fs.existsSync(file))
			.map((item) => ({ ...item, previous: fs.readFileSync(item.file) }));

		try {
			for (const { host } of live) {
				await internalNginx.generateConfig("proxy_host", host);
			}
			await internalNginx.reload();
		} catch (err) {
			logger.error(`Could not apply the universal country rule: ${err.message}`);
			for (const { file, previous } of live) {
				fs.writeFileSync(file, previous);
			}
			throw err;
		}
	},
};

export default internalGeoBlock;
