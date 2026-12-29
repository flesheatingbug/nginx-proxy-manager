/**
 * Works out which country rule a proxy host gets: its own, or the universal one from the
 * "geo-block" setting. The setting's "enforce" makes the universal rule win over a host's own.
 *
 * @param   {Object}  host       with geo_mode and geo_countries
 * @param   {Object}  [setting]  the "geo-block" setting row
 * @returns {{geo_mode: String, geo_countries: Array<String>}}
 */
export const effectiveGeoBlock = (host, setting) => {
	const universal = {
		geo_mode: setting?.value || "off",
		geo_countries: setting?.meta?.countries || [],
	};
	const enforced = setting?.meta?.enforce === true && universal.geo_mode !== "off";
	if (enforced || !host.geo_mode || host.geo_mode === "default") {
		return universal;
	}
	return { geo_mode: host.geo_mode, geo_countries: host.geo_countries || [] };
};
