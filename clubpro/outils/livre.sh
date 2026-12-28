#!/bin/bash
# livre.sh N "notes" : sauvegarde, dépôt local, bundle
set -e
N=$1; P=${3:-$((N-1))}; rm -rf /home/claude/proclub_v$N; cp -r /home/claude/proclub /home/claude/proclub_v$N
grep -q "Club Pro, version $N" /home/claude/proclub/game.js
cd /home/claude/gh/site/jeuduo; cp /home/claude/proclub/{sim,game,players,career,stadium,post}.js clubpro/
N=$N P=$P NOTES="$2" python3 - <<'Y'
import os
p='clubpro/MEMOIRE.md';s=open(p).read();n,q=os.environ['N'],os.environ['P'];a='`Club Pro, version %s`'
assert s.count(a%q)==1;open(p,'w').write(s.replace(a%q,a%n).rstrip()+'\n'+os.environ['NOTES'].strip()+'\n')
Y
git add -A; git -c user.name="ThibautGRAS" -c user.email="thibaut@users.noreply.github.com" commit -q -m "CLUB PRO v$N : troisieme jeu du depot, dossier clubpro/, carte sur la page de choix"
git bundle create /home/claude/gh/clubpro.bundle main..clubpro 2>&1 | tail -1; cp -r clubpro/. /home/claude/gh/jeuduo/clubpro/; cp /home/claude/gh/clubpro.bundle /mnt/user-data/outputs/; git log --oneline -1
