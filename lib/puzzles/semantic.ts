export type SemanticWord = {kind:"hidden-word"; associations:string[]};

const wordBase=65536;
export function packWord(text:string) {
  return [...text.normalize("NFKC").replace(/[\s!?.,·-]/g,"")].slice(0,16)
    .map((char,i)=>i*wordBase+char.charCodeAt(0));
}
export function unpackWord(values:readonly number[]) {
  return [...values].sort((a,b)=>a-b).map(n=>String.fromCharCode(n%wordBase)).join("");
}
export function isWordAnswer(values:number[]) {
  return values.length>0&&values.length<=16 &&
    values.every((n,i)=>{
      const char=n%wordBase;
      return Math.floor(n/wordBase)===i&&char>=0xac00&&char<=0xd7a3;
    });
}
