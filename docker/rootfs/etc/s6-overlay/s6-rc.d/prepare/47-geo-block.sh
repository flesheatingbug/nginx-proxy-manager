#!/command/with-contenv bash
# shellcheck shell=bash

set -e

log_info 'Geo Block ...'

GEO_INCLUDE=/etc/nginx/conf.d/include

# Loading a module twice stops nginx, so leave it alone if the user's own config loads it
if grep -qsE '^[[:space:]]*load_module.*ngx_http_geoip2_module' /data/nginx/custom/root_top.conf /etc/nginx/modules/*.conf; then
	rm -f "$GEO_INCLUDE/geo-block-module.conf"
else
	echo 'load_module /usr/lib/nginx/modules/ngx_http_geoip2_module.so;' > "$GEO_INCLUDE/geo-block-module.conf"
fi

if [ -s /data/geoip/country.mmdb ]; then
	cp "$GEO_INCLUDE/geo-block-country.conf.enabled" "$GEO_INCLUDE/geo-block-country.conf"
fi
