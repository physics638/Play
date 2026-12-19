import data from "./korean-vectors.json";

const dimensions=data.dimensions;
let dictionary:{indices:Map<string,number>;packed:string}|undefined;
function vectorDictionary(){
  dictionary??={indices:new Map(data.terms.split(" ").map((term,index)=>[term,index])),packed:atob(data.vectors)};
  return dictionary;
}

function vectorAt(packed:string,row:number){
  const vector=new Float32Array(dimensions);
  const offset=row*dimensions/2;
  let norm=0;
  for(let i=0;i<dimensions;i+=2){
    const pair=packed.charCodeAt(offset+i/2);
    const first=(pair&15)-7,second=(pair>>4)-7;
    vector[i]=first;vector[i+1]=second;
    norm+=first*first+second*second;
  }
  if(norm)for(let i=0;i<dimensions;i++)vector[i]/=Math.sqrt(norm);
  return vector;
}

function wordVector(word:string){
  const {indices,packed}=vectorDictionary();
  const exact=indices.get(word);
  if(exact!==undefined)return {vector:vectorAt(packed,exact),compound:false};

  // Split an unlisted compound into complete words, favoring longer parts.
  const paths=new Map<number,{parts:number[];weight:number}>([[0,{parts:[],weight:0}]]);
  for(let start=0;start<word.length;start++){
    const path=paths.get(start);
    if(!path||path.parts.length>=4)continue;
    for(let end=start+2;end<=Math.min(word.length,start+12);end++){
      const row=indices.get(word.slice(start,end));
      if(row===undefined)continue;
      const weight=path.weight+(end-start)**2;
      if(weight>(paths.get(end)?.weight??0))paths.set(end,{parts:[...path.parts,row],weight});
    }
  }
  const match=paths.get(word.length);
  if(!match){
    // Product, expense and material endings often wrap a known noun.
    const suffix=word.at(-1);
    if(suffix&&"품비값금료재물량액률율증권업용".includes(suffix)){
      const stem=indices.get(word.slice(0,-1));
      if(stem!==undefined&&word.length>=3)return {vector:vectorAt(packed,stem),compound:true};
    }
    return null;
  }
  const vector=new Float32Array(dimensions);
  match.parts.forEach((row,i)=>{
    const part=vectorAt(packed,row);
    const weight=i===match.parts.length-1?1.5:1;
    for(let j=0;j<dimensions;j++)vector[j]+=part[j]*weight;
  });
  return {vector,compound:true};
}

export function corpusSimilarity(first:string,second:string){
  const a=wordVector(first),b=wordVector(second);
  if(!a||!b)return null;
  let product=0,leftNorm=0,rightNorm=0;
  for(let i=0;i<dimensions;i++){
    const x=a.vector[i],y=b.vector[i];
    product+=x*y;leftNorm+=x*x;rightNorm+=y*y;
  }
  const cosine=leftNorm&&rightNorm?Math.max(0,product/Math.sqrt(leftNorm*rightNorm)):0;
  const compound=a.compound||b.compound;
  return {score:Math.min(compound?87:94,Math.round(100*cosine**0.86)),compound};
}
