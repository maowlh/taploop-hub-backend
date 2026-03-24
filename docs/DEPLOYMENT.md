# Hub Deployment

## Worker

- name: `taploop-hub-worker`
- config: `wrangler.toml`

## Required bindings

- `DB`
- `HUB_SERVICE_TOKEN`
- `DEFAULT_CURRENCY`

## Deployment model

This service should deploy from its own repo on merge to `main`.

The main runtime repo should not build or own this worker. It only needs a service binding pointing to this worker.
