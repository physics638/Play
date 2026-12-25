import {readFileSync,writeFileSync} from "node:fs";
const [database_id,database_name="play-db",name="play"]=process.argv.slice(2);
if(!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(database_id??"")||/^0+$/.test(database_id.replaceAll("-","")))throw Error("Provide the actual D1 database UUID");
const cfg=JSON.parse(readFileSync("dist/server/wrangler.json","utf8"));
const {main,assets,compatibility_date,compatibility_flags,no_bundle,rules}=cfg;
if(!cfg.d1_databases.some(d=>d.binding==="DB"))throw Error("Missing DB binding");
writeFileSync("dist/server/play.wrangler.json",JSON.stringify({name,main,assets,compatibility_date,compatibility_flags,no_bundle,rules,observability:{enabled:true,logs:{enabled:true,head_sampling_rate:1},traces:{enabled:true,head_sampling_rate:0.01}},d1_databases:[{binding:"DB",database_name,database_id}]},null,2)+"\n");
