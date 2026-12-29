cd /c/Users/yangm/orca/workspaces/ui5-lens/eelgrass
export SEMDIR=/c/Users/yangm/orca/scratch/semsearch
for mv in "labse en" "labse ko" "own256 both" "own256 en" "own128ns both" "own128ns en" "own64 both" "own64 en" "potionp ko" "potionp en" "staticmrlp ko" "staticmrlp en"; do
  set -- $mv; [ -f $SEMDIR/emb/$1.cls-$2.f32 ] && node scripts/exp/sem/evalsem.mjs $1 $2 2>&1 | grep -v 현재; 
done
