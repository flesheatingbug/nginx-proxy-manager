import fs from "node:fs";
import errs from "../lib/error.js";
import settingModel from "../models/setting.js";
import internalGeoBlock from "./geo-block.js";
import internalNginx from "./nginx.js";

// The API schema covers every setting, so which values belong to which is checked here
const settingFields = {
	"default-site": { values: ["congratulations", "404", "444", "redirect", "html"], meta: ["redirect", "html"] },
	"geo-block": { values: ["off", "allow", "block"], meta: ["countries", "enforce"] },
};

/**
 * @param   {Object}  data
 * @throws  {ValidationError}
 */
export const assertSettingFields = (data) => {
	const fields = settingFields[data.id];
	if (!fields) {
		return;
	}
	if (typeof data.value !== "undefined" && !fields.values.includes(data.value)) {
		throw new errs.ValidationError(`${data.value} is not a valid value for ${data.id}`);
	}
	const unknown = Object.keys(data.meta || {}).find((key) => !fields.meta.includes(key));
	if (unknown) {
		throw new errs.ValidationError(`${unknown} is not valid for ${data.id}`);
	}
};

const internalSetting = {
	/**
	 * @param  {Access}  access
	 * @param  {Object}  data
	 * @param  {String}  data.id
	 * @return {Promise}
	 */
	update: (access, data) => {
		let previous;

		return access
			.can("settings:update", data.id)
			.then((/*access_data*/) => {
				return internalSetting.get(access, { id: data.id });
			})
			.then((row) => {
				if (row.id !== data.id) {
					// Sanity check that something crazy hasn't happened
					throw new errs.InternalValidationError(
						`Setting could not be updated, IDs do not match: ${row.id} !== ${data.id}`,
					);
				}

				assertSettingFields(data);
				previous = { value: row.value, meta: row.meta };

				return settingModel.query().where({ id: data.id }).patch(data);
			})
			.then(() => {
				return internalSetting.get(access, {
					id: data.id,
				});
			})
			.then((row) => {
				if (row.id === "default-site") {
					// write the html if we need to
					if (row.value === "html") {
						fs.writeFileSync("/data/nginx/default_www/index.html", row.meta.html, { encoding: "utf8" });
					}

					// Configure nginx
					return internalNginx
						.deleteConfig("default")
						.then(() => {
							return internalNginx.generateConfig("default", row);
						})
						.then(() => {
							return internalNginx.test();
						})
						.then(() => {
							return internalNginx.reload();
						})
						.then(() => {
							return row;
						})
						.catch((/*err*/) => {
							internalNginx
								.deleteConfig("default")
								.then(() => {
									return internalNginx.test();
								})
								.then(() => {
									return internalNginx.reload();
								})
								.then(() => {
									// I'm being slack here I know..
									throw new errs.ValidationError("Could not reconfigure Nginx. Please check logs.");
								});
						});
				}

				if (row.id === "geo-block") {
					return internalGeoBlock.regenerateHosts().then(
						() => row,
						async () => {
							await settingModel.query().where({ id: row.id }).patch(previous);
							throw new errs.ValidationError("Could not reconfigure Nginx. Please check logs.");
						},
					);
				}
				return row;
			});
	},

	/**
	 * @param  {Access}   access
	 * @param  {Object}   data
	 * @param  {String}   data.id
	 * @return {Promise}
	 */
	get: (access, data) => {
		return access
			.can("settings:get", data.id)
			.then(() => {
				return settingModel.query().where("id", data.id).first();
			})
			.then((row) => {
				if (row) {
					return row;
				}
				throw new errs.ItemNotFoundError(data.id);
			});
	},

	/**
	 * This will only count the settings
	 *
	 * @param   {Access}  access
	 * @returns {*}
	 */
	getCount: (access) => {
		return access
			.can("settings:list")
			.then(() => {
				return settingModel.query().count("id as count").first();
			})
			.then((row) => {
				return Number.parseInt(row.count, 10);
			});
	},

	/**
	 * All settings
	 *
	 * @param   {Access}  access
	 * @returns {Promise}
	 */
	getAll: (access) => {
		return access.can("settings:list").then(() => {
			return settingModel.query().orderBy("description", "ASC");
		});
	},
};

export default internalSetting;
