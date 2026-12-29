# The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE.
# seconds of processor time by kind of browser process, every 15 s
while sleep 15; do ps -eo cputimes,rss,args | awk '/type=gpu-process/{g+=$1;gm+=$2} /type=renderer/{r+=$1;rm+=$2} END{print "cpu gpu",g,gm/1024"MB","renderer",r,rm/1024"MB"}'; free -m | awk 'NR==2{print "free",$7}'; done
