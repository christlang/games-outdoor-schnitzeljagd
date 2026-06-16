#!/bin/bash
source "$(dirname "$0")/.env"

npm run build

scp -r dist/* $HOST:/home/lange/html/games/schnitzeljagd
scp -r games $HOST:/home/lange/html/games/schnitzeljagd

echo " "
echo "open https://$HOST/games/schnitzeljagd/"