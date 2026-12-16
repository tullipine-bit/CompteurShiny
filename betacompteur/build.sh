#!/bin/sh
# Compile CompteurShiny.exe (Windows 64 bits) depuis Linux avec mingw-w64.
set -e
cd "$(dirname "$0")"
x86_64-w64-mingw32-windres res.rc -O coff -o res.o
x86_64-w64-mingw32-gcc -O2 -Wall -municode -mwindows -static -s main.c cjson/cJSON.c res.o -o CompteurShiny.exe \
  -lgdiplus -lgdi32 -luser32 -lkernel32 -lcomctl32 -lshell32 -ladvapi32 -lcomdlg32 -lwinhttp -lm
echo "OK : CompteurShiny.exe"
