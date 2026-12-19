import { compareKoreanWords } from "@/lib/puzzles/word-similarity";

export const dynamic="force-dynamic";
function reply(payload:unknown,status=200){
  return Response.json(payload,{status,headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:Request){
  const raw=await request.text();
  if(raw.length>1024)return reply({error:"비교할 단어가 너무 깁니다."},400);
  let body:{first?:unknown;second?:unknown}|null;
  try{body=JSON.parse(raw);}catch{return reply({error:"입력을 확인해 주세요."},400);}
  if(typeof body?.first!=="string"||typeof body?.second!=="string"||body.first.length>64||body.second.length>64){
    return reply({error:"두 단어를 한글로 입력해 주세요."},400);
  }
  const result=compareKoreanWords(body.first,body.second);
  return result?reply({result}):reply({error:"1~40자의 한글 단어를 양쪽에 입력하세요."},400);
}
