#!/usr/bin/env bash
# Managed by Nearly Done ops: the loader is ops/scripts/env/load-env.sh; this shim keeps `scripts/load-env.sh` working.
exec "${OPS:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/ops}/scripts/env/load-env.sh" "$@"
