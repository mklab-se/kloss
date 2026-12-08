# kloss shortcuts. Run `just` to list them.

_default:
    @just --list

# Wake kloss on Azure before a class (it sleeps after a few idle minutes)
warm-up url="":
    bun scripts/warm-up.ts {{url}}

# Wake kloss and keep it awake until Ctrl-C (sleeping wipes every session)
keep-warm url="":
    bun scripts/warm-up.ts --keep-warm {{url}}
