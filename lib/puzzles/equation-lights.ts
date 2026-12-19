import { randomIndex } from "../heavy13";

export const equationKeys="0123456789+-×÷^=";
export const signalAttempts=6;
const base=equationKeys.length;

export type EquationProblem={kind:"equation-traffic";length:number};
export type Lamp="exact"|"elsewhere"|"absent";
export type EquationFeedback={values:number[];lamps:Lamp[]};

export function tidyEquation(text:string){
  return text.normalize("NFKC").replace(/\*/g,"×").replace(/\//g,"÷").replace(/−/g,"-").replace(/\s/g,"");
}
export function encodeEquation(text:string){
  return [...tidyEquation(text)].flatMap((key,i)=>{
    const id=equationKeys.indexOf(key);
    return id<0?[]:[i*base+id];
  });
}
export function decodeEquation(values:number[]){
  return [...values].sort((a,b)=>a-b).map(n=>equationKeys[n%base]??"").join("");
}
const expr=/^(0|[1-9]\d*)([+\-×÷^](0|[1-9]\d*))*$/;
const precedence:Record<string,number>={"+":1,"-":1,"×":2,"÷":2,"^":3};
type Fraction = [numerator:bigint,denominator:bigint];
const zero=BigInt(0),one=BigInt(1),maxExponent=BigInt(999);

function combine(left:Fraction,right:Fraction,operator:string):Fraction|null{
  const [a,b]=left,[c,d]=right;
  switch(operator){
    case "+":return [a*d+c*b,b*d];
    case "-":return [a*d-c*b,b*d];
    case "×":return [a*c,b*d];
    case "÷":return c===zero?null:[a*d,b*c];
    case "^":
      if(c%d!==zero||c/d<zero||c/d>maxExponent||(a===zero&&c===zero))return null;
      return [a**(c/d),b**(c/d)];
    default:return null;
  }
}
function evaluate(side:string):Fraction|null{
  const tokens=side.match(/\d+|[+\-×÷^]/g)??[];
  let cursor=0;
  function expression(minimum:number):Fraction|null{
    let value:Fraction|null=[BigInt(tokens[cursor++]),one];
    while(value&&precedence[tokens[cursor]]>=minimum){
      const operator=tokens[cursor++],priority=precedence[operator];
      const right=expression(operator==="^"?priority:priority+1);
      value=right&&combine(value,right,operator);
    }
    return value;
  }
  return expression(1);
}
export function validProbe(problem:EquationProblem,values:unknown):values is number[]{
  return Array.isArray(values)&&values.length===problem.length&&[...values].sort((a,b)=>a-b)
    .every((value,index)=>Number.isInteger(value)&&value>=0&&Math.floor(value/base)===index);
}
export function validEquation(problem:EquationProblem,values:unknown):values is number[]{
  if(!validProbe(problem,values))return false;
  const sides=decodeEquation(values).split("=");
  if(sides.length<2||!sides.every(side=>expr.test(side)))return false;
  const left=evaluate(sides[0]);
  return Boolean(left&&sides.slice(1).every(side=>{
    const right=evaluate(side);
    return right&&left[0]*right[1]===right[0]*left[1];
  }));
}
export function lampsFor(answer:number[],guess:number[]):Lamp[]{
  const secret=decodeEquation(answer), text=decodeEquation(guess);
  const result:Lamp[]=Array.from(text,()=>("absent"));
  const remaining:Record<string,number>={};
  for(let i=0;i<text.length;i++){
    if(text[i]===secret[i])result[i]="exact";
    else if(secret[i]!==undefined)remaining[secret[i]]=(remaining[secret[i]]??0)+1;
  }
  for(let i=0;i<text.length;i++)if(result[i]!=="exact"&&remaining[text[i]]>0){
    result[i]="elsewhere";remaining[text[i]]--;
  }
  return result;
}
export function createEquation(round:number){
  const length=round+6;
  for(let i=0;i<150;i++){
    const a=2+randomIndex(49),b=1+randomIndex(15),c=1+randomIndex(19);
    const exponent=2+randomIndex(2),small=2+randomIndex(6);
    const examples=[
      a+"+"+b+"-"+c+"="+(a+b-c),
      a+"×"+b+"+"+c+"="+(a*b+c),
      a+"-"+b+"="+(a-b),
      a+"×"+b+"="+(a*b),
      (a*b)+"÷"+b+"="+a,
      (a*b)+"÷"+b+"+"+c+"="+(a+c),
      small+"^"+exponent+"-"+b+"="+(small**exponent-b),
      a+"+"+small+"^"+exponent+"="+(a+small**exponent),
      (a+b)+"+"+c+"="+a+"+"+(b+c)
    ].filter(text=>text.length===length&&text.split("=").length===2&&text.split("=").every(part=>expr.test(part)));
    if(examples.length)return {problem:{kind:"equation-traffic" as const,length},
      solution:encodeEquation(examples[randomIndex(examples.length)])};
  }
  const example=["13+6=19","4×8-5=27","5×8-13=27"][round-1];
  return {problem:{kind:"equation-traffic" as const,length},solution:encodeEquation(example)};
}
