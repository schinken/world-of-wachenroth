#!/bin/sh
# Standard views of the village landmarks: tools/vviews.sh <prefix> [group]
# Each view: x,y,yaw,pitch,dist,heroX,heroY (the hero stands outside).
p=${1:-v}
g=${2:-all}
args=""
case $g in all|shop) args="$args 1021,710,3.14,0.22,18,1021,726=shots/$p-shop-front.png 1021,709,3.9,0.35,26,1035,726=shots/$p-shop-se.png 1021,709,2.6,0.9,45,1021,726=shots/$p-shop-above.png 1021,707,3.14,0.5,10,1021,707=shots/$p-shop-inside.png";; esac
case $g in all|kiga) args="$args 1434,768,3.14,0.3,28,1434,790=shots/$p-kiga-garden.png 1436,752,0.2,0.35,32,1436,730=shots/$p-kiga-north.png 1434,765,2.5,0.85,60,1434,790=shots/$p-kiga-above.png 1430,778,2.2,0.3,16,1430,790=shots/$p-kiga-play.png";; esac
case $g in all|hall) args="$args 1468,812,-1.6,0.25,38,1500,812=shots/$p-hall-east.png 1462,826,3.6,0.25,26,1470,845=shots/$p-hall-foyer.png 1462,806,2.3,0.8,70,1490,840=shots/$p-hall-above.png";; esac
case $g in all|works) args="$args 1440,1170,2.5,0.55,170,1440,1170=shots/$p-works-sw.png 1475,1205,0.8,0.25,55,1475,1205=shots/$p-works-tower.png 1420,1160,-1.4,0.18,50,1420,1160=shots/$p-works-yard.png 1235,1105,0.5,0.35,60,1235,1105=shots/$p-works-heaps.png 1565,1160,-0.9,0.3,55,1565,1160=shots/$p-works-depot.png 1400,1100,0.2,0.3,80,1400,1080=shots/$p-works-north.png";; esac
node tools/vshot.js $args 2>&1 | grep -v "^log b\|404\|^drawn\|^saved" 
