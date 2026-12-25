// Compare equally random seats. A simulation describes this policy only, not human win rates.
import { createServer } from "vite";
import { randomInt } from "node:crypto";
const vite=await createServer({configFile:false,logLevel:"silent",optimizeDeps:{noDiscovery:true,include:[]},
  server:{middlewareMode:true,hmr:false,watch:null}});
const [heavy,cards,walls]=await Promise.all(["heavy13","card-janggi","wall-go"]
  .map(name=>vite.ssrLoadModule("/lib/"+name+".ts"))).finally(()=>vite.close());
const samples=Number(process.argv[2]??1000);
if(!Number.isSafeInteger(samples)||samples<1)throw Error("Expected a positive sample count");

function table(n){
  const seats=Array.from({length:n},(_,i)=>heavy.newSeat("Bot"+i,String(i)));
  return {...heavy.makeRoom("BALANCE",n,seats[0]),seats};
}
function stones(n){
  const room=table(n);
  heavy.startMatch(room,0);
  while(room.phase!=="finished"){
    if(room.phase==="reveal"){heavy.advanceClock(room,room.until);continue;}
    for(const seat of room.seats){
      const tactics=["normal",...(seat.rainbow?["rainbow"]:[]),...(seat.pass?["pass"]:[])];
      heavy.submit(room,seat,{card:seat.hand[randomInt(seat.hand.length)],lane:randomInt(room.piles.length),
        tactic:tactics[randomInt(tactics.length)]},0);
    }
  }
  return room.seats.map((_,i)=>-room.seats[(i+room.initialLead)%n].score);
}
function wall(game,n){
  const board=walls.newWallBoard(game,n);
  while(board.phase!=="finished")walls.applyWallAction(board,board.actor,walls.automaticWallAction(board));
  const {scores,largest}=walls.territories(board);
  return scores.map((_,i)=>{
    const seat=(i+board.lead)%n;
    return scores[seat]*(board.side**2+1)+largest[seat];
  });
}
function janggi(){
  const room=table(2),s=cards.newCardJanggi(room,0);
  while(s.stage!=="result"){
    if(s.stage==="program"){cards.tickCardJanggi(room,s,room.until);continue;}
    const side=(s.first+s.turn)%2;
    const moves=s.board.flatMap((piece,from)=>piece?.side===side?
      cards.cardTargets(s.board,from,s.programs[side][0]).map(to=>({from,to})):[]);
    const move=moves.length?{kind:"janggi-step",...moves[randomInt(moves.length)]}:{kind:"janggi-discard"};
    if(!cards.playCardJanggi(room,s,room.seats[side].id,{...move,turn:s.turn},0))throw Error("Invalid turn");
  }
  return [room.seats[s.first].score,room.seats[1-s.first].score];
}
function simulate(game,size,play){
  const shares=Array(size).fill(0);
  let ties=0;
  for(let trial=0;trial<samples;trial++){
    const scores=play(size);
    const winners=scores.map(s=>s===Math.max(...scores));
    const count=winners.filter(Boolean).length;
    if(count>1)ties++;
    winners.forEach((won,i)=>{if(won)shares[i]+=1/count;});
  }
  console.log(game,size,samples,"shares (%)",shares.map(n=>(100*n/samples).toFixed(2)),"ties",ties);
}
const filter=process.argv[3];
if(!filter||filter==="card-janggi")simulate("card-janggi",2,janggi);
for(const size of heavy.SIZES){
  if(!filter||filter==="heavy13-"+size)simulate("heavy13",size,stones);
}
for(const game of walls.WALL_GAMES)for(const size of walls.WALL_SIZES){
  if(!filter||filter===game+"-"+size)simulate(game,size,n=>wall(game,n));
}
