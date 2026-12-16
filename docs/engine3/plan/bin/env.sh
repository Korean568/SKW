# source me: S, L, NODE_PATH, PATH (h, hx, gate, sig on PATH)
export S=/tmp/claude-0/-home-user-SKW/7742648a-7a7c-5efd-b5e7-4c312f4bed53/scratchpad/three
export L=$S/locks
mkdir -p $L $S/notes $S/shots
export NODE_PATH=$S/node_modules:$(npm root -g)
export PATH=$S/bin:$S/node_modules/.bin:$PATH
export SKW_SIG=${SKW_SIG:-$S/sig}
