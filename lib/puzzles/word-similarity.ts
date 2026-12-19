import { corpusSimilarity } from "./korean-vectors";
import { SEMANTIC_BANK,WORD_ALIASES } from "./semantic-bank";
import lexical from "./noun-semantics.json";

const affinities=[32,45,56,95,96,98];
const direct=new Map<string,Map<string,number>>();
const concepts=new Map<string,Set<number>>();
function edge(a:string,b:string,score:number){
  for(const [from,to] of [[a,b],[b,a]]){
    const links=direct.get(from)??new Map<string,number>();
    links.set(to,Math.max(links.get(to)??0,score));direct.set(from,links);
  }
}
for(const entry of SEMANTIC_BANK.flat()){
  const [word,...clues]=entry;
  clues.forEach((clue,i)=>edge(word,clue,affinities[i]));
}
for(const [word,aliases] of Object.entries(WORD_ALIASES))for(const alias of aliases)edge(word,alias,97);
for(const group of lexical.synonyms){
  group.forEach((from,i)=>group.slice(i+1).forEach(to=>edge(from,to,97)));
}
lexical.groups.forEach((group,i)=>[group.label,...group.words].forEach(word=>{
  const normalized=koreanWord(word);
  if(!normalized)return;
  const memberships=concepts.get(normalized)??new Set<number>();
  memberships.add(i);concepts.set(normalized,memberships);
}));

// Alternate names inherit the same categories as the words they describe.
const categoryIds=new Map(lexical.groups.map((group,i)=>[koreanWord(group.label)!,i]));
for(const group of lexical.synonyms){
  const names=group.map(koreanWord).filter((word):word is string=>word!==null);
  const memberships=new Set(names.flatMap(name=>[...(concepts.get(name)??[])]));
  const category=names.map(name=>categoryIds.get(name)).find(id=>id!==undefined);
  for(const name of names){
    if(memberships.size)concepts.set(name,new Set([...(concepts.get(name)??[]),...memberships]));
    if(category!==undefined)categoryIds.set(name,category);
  }
}

function lexicalLookup(word:string){
  const exact=concepts.get(word);
  if(exact)return {memberships:exact,compound:false};
  const components=new Set<number>();
  for(let i=0;i<word.length;i++)for(let length=2;length<=7&&i+length<=word.length;length++){
    const root=word.slice(i,i+length);
    if(root!==word)for(const group of concepts.get(root)??[])components.add(group);
  }
  return {memberships:components,compound:true};
}

export function koreanWord(input:string){
  const text=input.normalize("NFKC").trim().replace(/[\s·-]/g,"");
  return /^[가-힣]{1,40}$/.test(text)?text:null;
}
function spellingScore(a:string,b:string){
  const gram=(word:string)=>new Set(Array.from({length:Math.max(0,word.length-1)},(_,i)=>word.slice(i,i+2)));
  const first=gram(a),second=gram(b);
  const overlap=[...first].filter(g=>second.has(g)).length;
  // Compound forms can share a meaningful stem, but spelling is weak evidence by itself.
  if(a.length>1&&b.length>1&&(a.includes(b)||b.includes(a)))return Math.min(62,32+Math.round(36*Math.min(a.length,b.length)/Math.max(a.length,b.length)));
  if(!first.size||!second.size)return 0;
  return Math.round(55*(2*overlap)/(first.size+second.size));
}
function jamoResemblance(first:string,second:string){
  if(first.length<2||second.length<2)return 0;
  const bigrams=(word:string)=>{
    const letters=[...word.normalize("NFD")];
    return new Set(letters.slice(1).map((letter,i)=>letters[i]+letter));
  };
  const a=bigrams(first),b=bigrams(second);
  const common=[...a].filter(pair=>b.has(pair)).length;
  return Math.round(24*2*common/(a.size+b.size));
}
export type WordComparison={score:number;method:"동일 표기"|"뜻·연상"|"말뭉치 벡터"|"표기 단서"|"자료 부족";reason:string};
export function compareKoreanWords(a:string,b:string):WordComparison|null{
  const one=koreanWord(a),two=koreanWord(b);
  if(!one||!two)return null;
  if(one===two)return {score:100,method:"동일 표기",reason:"띄어쓰기를 정리한 두 단어가 같습니다."};
  const linked=direct.get(one)?.get(two);
  if(linked!==undefined)return {score:linked,method:"뜻·연상",reason:"두 단어의 동의어 또는 직접적인 연상 관계를 반영했습니다."};
  const first=lexicalLookup(one), second=lexicalLookup(two);
  const firstCategory=categoryIds.get(one),secondCategory=categoryIds.get(two);
  const category=firstCategory!==undefined&&!second.compound&&second.memberships.has(firstCategory)?firstCategory:
    secondCategory!==undefined&&!first.compound&&first.memberships.has(secondCategory)?secondCategory:undefined;
  if(category!==undefined){
    const group=lexical.groups[category];
    const topic=group.relation==="topic";
    return {score:topic?89:96,method:"뜻·연상",
      reason:"두 단어가 ‘"+group.label+"’ "+(topic?"주제로 연결됩니다.":"범주로 연결됩니다.")};
  }
  const corpus=corpusSimilarity(one,two);
  function strongest(meaning:WordComparison):WordComparison{
    if(!corpus||corpus.score<=meaning.score)return meaning;
    return {score:corpus.score,method:"말뭉치 벡터",
      reason:corpus.compound?"합성어를 이루는 단어들의 사용 맥락을 비교했습니다.":"한국어 말뭉치에서 두 단어가 비슷한 맥락에 쓰이는 정도를 비교했습니다."};
  }
  const shared=[...first.memberships].filter(i=>second.memberships.has(i));
  const spelling=spellingScore(one,two);
  if(shared.length){
    const compound=first.compound||second.compound;
    return strongest({score:compound?Math.max(spelling,54):Math.min(88,70+4*Math.min(shared.length,4)+Math.round(spelling*.17)),method:"뜻·연상",
      reason:(compound?"단어 구성 요소의 공통 주제: ":"공통 주제: ")+shared.map(i=>lexical.groups[i].label).join(" · ")});

  }
  const otherParents=new Set([...second.memberships].map(i=>lexical.groups[i].parent));
  const broad=[...new Set([...first.memberships].map(i=>lexical.groups[i].parent).filter(label=>otherParents.has(label)))];
  if(broad.length&&spelling<45)return strongest({score:first.compound||second.compound?32:45,method:"뜻·연상",reason:"넓은 의미 범주: "+broad.join(" · ")});
  const nearby=direct.get(one),there=direct.get(two);
  let indirect=0;
  if(nearby&&there)for(const [pivot,score] of nearby){
    indirect=Math.max(indirect,Math.round(Math.min(score,there.get(pivot)??0)*.65));
  }
  if(indirect>spelling)return strongest({score:indirect,method:"뜻·연상",reason:"두 단어가 함께 연상시키는 단어를 반영했습니다."});
  const resemblance=jamoResemblance(one,two);
  const adjusted=Math.max(spelling,resemblance);
  return strongest(adjusted>1
    ?{score:adjusted,method:"표기 단서",reason:"의미 자료가 적어 겹치는 한글 음절이나 자모를 비교했습니다."}
    :{score:1,method:"자료 부족",reason:"두 단어를 연결할 의미나 표기 단서가 부족해 최저점으로 표시합니다."});
}
