# Crossword: development automation. Run `make help` for available targets.
# The shared targets come from the sibling ops checkout, pinned in ops.json.

OPS ?= ../ops
include $(OPS)/make/common.mk
include $(OPS)/make/node.mk

.PHONY: bench
bench: ## Benchmark template fills on fixed seeds (WORDS=<WORD;SCORE file>, ARGS="--style american --seeds 40")
	@$(TSX) bench/bench.ts $(if $(WORDS),--words "$(WORDS)") $(ARGS)
