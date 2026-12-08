# kloss shortcuts. Run `just` to list them.

_default:
    @just --list

# Wake kloss on Azure before a class (it sleeps after a few idle minutes)
warm-up url="":
    bun scripts/warm-up.ts {{url}}

# Wake kloss and keep it awake until Ctrl-C (sleeping wipes every session)
keep-warm url="":
    bun scripts/warm-up.ts --keep-warm {{url}}

# Show the class password (any e-mail address plus this logs in)
password:
    @azd env get-value KLOSS_PASSWORD 2>/dev/null || echo "No KLOSS_PASSWORD in the azd environment: run azd up first" >&2

# Show your admin password for /admin, where MCP is turned on and off
admin-password:
    @azd env get-value KLOSS_ADMIN_PASSWORD 2>/dev/null || echo "No KLOSS_ADMIN_PASSWORD in the azd environment: run azd up first" >&2
