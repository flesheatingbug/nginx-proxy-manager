# Builds this fork on top of the official image, straight from a git checkout, so that
# one "docker build" is all that's needed. See docs/src/advanced-config/index.md

ARG NPM_VERSION=2.17.1

FROM node:22-slim AS frontend
WORKDIR /build
COPY frontend/package.json frontend/yarn.lock ./
RUN yarn install --frozen-lockfile
COPY frontend ./
RUN yarn locale-compile && yarn build

FROM jc21/nginx-proxy-manager:${NPM_VERSION}
COPY backend /app
COPY --from=frontend /build/dist /app/frontend
COPY docker/rootfs /
WORKDIR /app
RUN yarn install \
	&& yarn cache clean \
	&& rm -rf /etc/s6-overlay/s6-rc.d/user/contents.d/frontend /etc/nginx/conf.d/dev.conf \
	&& chmod 644 /etc/logrotate.d/nginx-proxy-manager
