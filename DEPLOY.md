# Deploying aurify-mcp

The gateway joins the existing `refina_network` on the home server and is
reached by Hermes over localhost. It needs no database, no migration job, and no
public hostname.

> **Status:** steps 1 and 2 are already applied on the home server, for both
> `~/web/staging/refinamicroservices` and `~/web/production/refinamicroservices`.
> They are kept here as the record of what was added and how to reproduce it.
>
> Staging is defined but dormant: no `stg-refina-*` container is running and the
> staging `.env` holds only the MCP image variables, so `stg-refina-mcp` cannot
> start until the rest of the staging stack is restored.

## 1. Add the service to the production compose file

In `~/web/production/refinamicroservices/docker-compose.yml`, alongside
`prod-refina-bff`:

```yaml
  prod-refina-mcp:
    container_name: prod-refina-mcp
    image: ${PROD_REFINA_MCP_IMAGE}:${PROD_REFINA_MCP_IMAGE_TAG}
    environment:
      PORT: 8080
      BFF_BASE_URL: http://prod-refina-bff:8080
      AUTH_BASE_URL: http://prod-refina-auth:8080
      MCP_ALLOW_DELETE: "false"
      REQUEST_TIMEOUT_MS: 15000
    ports:
      # Host-only. Hermes runs as a process on the host, not in a container, so
      # it reaches the gateway over loopback — there is no reason to expose this
      # to the network, let alone the internet.
      - "127.0.0.1:8090:8080"
    depends_on:
      - prod-refina-bff
      - prod-refina-auth
    restart: unless-stopped
    networks:
      - refina_network
```

Staging is the same block with `stg-` names, `refina_staging_network`, and port
`127.0.0.1:8091` so it does not collide with production on 8090.

## 2. Add the image variables to `.env`

Production — `~/web/production/refinamicroservices/.env`:

```
PROD_REFINA_MCP_IMAGE=ghcr.io/aurify-org/aurify-mcp/refina-mcp
PROD_REFINA_MCP_IMAGE_TAG=v2026.1
```

Staging — `~/web/staging/refinamicroservices/.env`:

```
STG_REFINA_MCP_IMAGE=ghcr.io/aurify-org/aurify-mcp/refina-mcp
STG_REFINA_MCP_IMAGE_TAG=v2026.1s
```

The CI/CD pipeline rewrites the `*_IMAGE_TAG` line on every tagged release with
`sed -i "s|^..._IMAGE_TAG=.*|...|"`, which only substitutes an existing line —
it will not append one. If the line is missing, the deploy reports success while
compose keeps using the old tag.

## 3. Push a tag

```bash
git tag v2026.1 && git push origin v2026.1
```

The workflow tests, builds, pushes to GHCR, then SSHes over Tailscale and runs
`docker compose up -d prod-refina-mcp`.

## 4. Verify

```bash
ssh mifta@homeserver 'curl -s http://127.0.0.1:8090/health'
# {"status":true,"service":"aurify-mcp"}
```

## 5. Point Hermes at it

Mint a token, then add the server to `~/.hermes/config.yaml` and run
`/reload-mcp`. See the README for the config block and the `hermes mcp test`
check.
