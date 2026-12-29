import { migrate as logger } from "../logger.js";

const migrateName = "geo_block_universal";

/**
 * Hosts without a rule of their own now follow the universal one, which starts as "off"
 *
 * @see http://knexjs.org/#Schema
 *
 * @param   {Object} knex
 * @returns {Promise}
 */
const up = (knex) => {
	logger.info(`[${migrateName}] Migrating Up...`);

	return knex("proxy_host")
		.where("geo_mode", "off")
		.update({ geo_mode: "default" })
		.then(() => {
			logger.info(`[${migrateName}] proxy_host Table updated`);
		});
};

/**
 * Undo Migrate
 *
 * @param   {Object} knex
 * @returns {Promise}
 */
const down = (knex) => {
	logger.info(`[${migrateName}] Migrating Down...`);

	return knex("proxy_host")
		.where("geo_mode", "default")
		.update({ geo_mode: "off" })
		.then(() => {
			logger.info(`[${migrateName}] proxy_host Table updated`);
		});
};

export { up, down };
