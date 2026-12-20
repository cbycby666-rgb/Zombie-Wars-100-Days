#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
bin=$(mktemp /tmp/fogfield.XXXXXXXX)
trap 'rm -f "$bin"' EXIT
mpicxx -std=c++17 -O3 field.cpp -o "$bin"
mpiexec -n "${1:-4}" "$bin" "${2:-64}" "${3:-10}"
