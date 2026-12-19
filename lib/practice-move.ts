import { comparePlacement, placementPenalty, profile, randomIndex, total } from "./heavy13";
import type { Move, Tactic, View } from "./heavy13";

// A bot has the same view as a player, including the public record of used stones.
export function practiceMove(view:View):Move {
  const weights=view.piles.map(total);
  const config=profile(view.size);
  const first=view.seats.findIndex(seat=>seat.id===view.first);
  const priority=(index:number)=>(index-first+view.size)%view.size;
  const mine=priority(view.seats.findIndex(seat=>seat.id===view.me.id));
  const opponents=view.seats.flatMap((seat,i)=>{
    if(seat.id===view.me.id)return [];
    const hand=[...config.hand],chips={rainbow:config.chips,pass:config.chips};
    for(const round of view.history){
      const used=round.steps.find(step=>step.id===seat.id);
      if(!used)continue;
      hand.splice(hand.indexOf(used.card),1);
      if(used.tactic!=="normal")chips[used.tactic]--;
    }
    return [{priority:priority(i),hand,chips}];
  });
  const scenarios=Array.from({length:16},()=>opponents.map(opponent=>{
    const card=opponent.hand[randomIndex(opponent.hand.length)];
    const safe=weights.flatMap((weight,lane)=>weight+card<13?[lane]:[]);
    const lane=safe.length&&randomIndex(5)!==0?safe[randomIndex(safe.length)]:randomIndex(weights.length);
    const chip=randomIndex(10);
    const tactic:Tactic=chip===0&&opponent.chips.pass?"pass":chip<3&&opponent.chips.rainbow?"rainbow":"normal";
    return {priority:opponent.priority,move:{card,lane,tactic}};
  }));
  const tactics:Tactic[]=["normal"];
  if(view.me.rainbow)tactics.push("rainbow");
  if(view.me.pass)tactics.push("pass");
  let best:Move={card:view.me.hand[0],lane:0,tactic:"normal"},bestCost=Infinity;
  for(const card of new Set(view.me.hand))for(let lane=0;lane<weights.length;lane++)for(const tactic of tactics){
    const move={card,lane,tactic},own={priority:mine,move},danger=lane===view.riskLane;
    let cost=0;
    for(const scenario of scenarios){
      const order=[...scenario.filter(other=>other.move.lane===lane),own].sort(comparePlacement);
      let weight=weights[lane],count=view.piles[lane].length;
      for(const placement of order){
        const next=placement.move.card;
        const penalty=placementPenalty(weight,count,next,danger);
        cost+=placement===own?penalty:-penalty/(2*view.size);
        weight=penalty?next:weight+next;
        count=penalty?1:count+1;
      }
    }
    const chipCost=tactic==="normal"?0:0.11*(view.me.hand.length-1)/view.me[tactic];
    const expected=cost/scenarios.length+chipCost-card*.045+randomIndex(50)*.001;
    if(expected<bestCost){bestCost=expected;best=move;}
  }
  return best;
}
