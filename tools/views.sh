#!/bin/sh
# Standard street views of the houses: tools/views.sh <prefix>
p=${1:-v}
node tools/hshot.js \
  "1439,899,2.4,0.2,14=shots/$p-street.png" \
  "1433,975,3.3,0.25,18=shots/$p-church.png" \
  "1505,1000,3.1,0.2,16=shots/$p-townhall.png" \
  "1347,776,3.3,0.2,14=shots/$p-butcher.png" \
  "1459,859,1.2,0.25,16=shots/$p-bank.png" \
  "1440,900,2.4,0.8,60=shots/$p-above.png" 2>&1 | grep -v "^log b\|404"
