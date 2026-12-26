#!/bin/bash
# Starts the game. Close the window to stop it.
cd "$(dirname "$0")" || exit 1
PY=""
for p in /opt/homebrew/bin/python3 /usr/local/bin/python3 "$HOME/opt/anaconda3/bin/python3" "$HOME/anaconda3/bin/python3" "$HOME/miniconda3/bin/python3" "$HOME/miniforge3/bin/python3" /opt/anaconda3/bin/python3 /opt/miniconda3/bin/python3 /Library/Frameworks/Python.framework/Versions/Current/bin/python3; do
  if [ -x "$p" ] && "$p" -c 'import sys; sys.exit(sys.version_info < (3,7))' 2>/dev/null; then PY="$p"; break; fi
done
if [ -z "$PY" ] && xcode-select -p >/dev/null 2>&1 && [ -x /usr/bin/python3 ]; then PY=/usr/bin/python3; fi
if [ -z "$PY" ]; then echo "This Mac needs Python. Install it from https://www.python.org/downloads/ and start the game again."; read -r -p "Press Return to close."; exit 1; fi
if command -v caffeinate >/dev/null; then caffeinate -i "$PY" server.py; else "$PY" server.py; fi
read -r -p "Press Return to close."
