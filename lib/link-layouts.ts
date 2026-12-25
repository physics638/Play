export const linkPalette = [
  "#b13e40","#1662a4","#1d7548","#703e9d","#9e5918","#0b6971","#853658",
  "#445e24","#3d438c","#8f4331","#386687","#7b592b","#983e77","#315c4c"
] as const;
export const linkLetters="ABCDEFGHIJKLMN";
const shapes=[
  {name:"십자", side:9, inside:(r:number,c:number)=>Math.abs(r-4)<=2||Math.abs(c-4)<=2},
  {name:"계단", side:9, inside:(r:number,c:number)=>c>=Math.max(0,Math.floor(r/2)-1)&&c<=Math.min(8,5+Math.floor(r/2))},
  {name:"고리", side:9, inside:(r:number,c:number)=>!(Math.abs(r-4)<=1&&Math.abs(c-4)<=1)&&!(Math.abs(r-4)===4&&Math.abs(c-4)===4)},
  {name:"모래시계", side:9, inside:(r:number,c:number)=>Math.abs(c-4)<=2+Math.floor(Math.abs(r-4)/2)},
  {name:"쌍섬", side:9, inside:(r:number,c:number)=>c<3||c>5||Math.abs(r-4)<=1},
  {name:"마름모", side:9, inside:(r:number,c:number)=>Math.abs(r-4)+Math.abs(c-4)<=4},
  {name:"육각형", side:9, inside:(r:number,c:number)=>Math.abs(c-4)<=4-Math.max(0,Math.abs(r-4)-2)},
  {name:"열쇠구멍", side:9, inside:(r:number,c:number)=>(r-2)**2+(c-4)**2<=12||r>=4&&Math.abs(c-4)<=2},
  {name:"빗살", side:9, inside:(r:number,c:number)=>c<=3||r%3!==2},
  {name:"물결", side:9, inside:(r:number,c:number)=>Math.abs(c-[3,4,5,5,4,3,3,4,5][r])<=2},
] as const;

export const linkLayoutCount=shapes.length;
export const linkLayoutNames=shapes.map(s=>s.name);
export function isLinkShape(value:unknown):value is number {
  return typeof value==="number"&&Number.isInteger(value)&&value>=0&&value<linkLayoutCount;
}
export function linkLayout(index:number){
  const shape=shapes[index];
  return {name:shape.name,side:shape.side,blocked:Array.from({length:shape.side**2},(_,cell)=>cell)
    .filter(cell=>!shape.inside(Math.floor(cell/shape.side),cell%shape.side))};
}
