// Local previews for explicitly supplied lists. No credential access, video
// downloads, marketplace search, publishing, background jobs or persistent cache.
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {localPoster,runRosterIntake} from './roster-intake.mjs';
import {readListFile} from './roster-list-file.mjs';
import {readReviewedCatalog} from './reviewed-catalog.mjs';

export async function previewRosters(catalogSnapshot, pairs, output) {
  if (!pairs.length || pairs.length > 10 || pairs.some(([video,file])=>!video || !file || file==='-'))
    throw Error('Supply 1–10 explicit video and list-file pairs');
  const stats={seller_checks:0,reference_candidates:0};
  const post=await localPoster({catalogSnapshot,stats});
  mkdirSync(output,{mode:0o700});
  const rows=[];
  for (const [video,file] of pairs) {
    const before={...stats};
    const started=performance.now();
    const number=rows.length+1;
    try {
      const result=await runRosterIntake({video,list:readListFile(file),post});
      const deltas=Object.fromEntries(Object.keys(stats).map(k=>[k,stats[k]-before[k]]));
      const summary={number,...result.summary,...deltas,elapsed_ms:Math.round(performance.now()-started)};
      writeFileSync(join(output,number+'.md'),result.review_markdown,{flag:'wx',mode:0o600});
      writeFileSync(join(output,number+'.csv'),result.roster_csv,{flag:'wx',mode:0o600});
      rows.push(summary);
    } catch {
      rows.push({number,error:'PREVIEW_FAILED'});
    }
  }
  writeFileSync(join(output,'summary.json'),JSON.stringify(rows,null,2)+'\n',{flag:'wx',mode:0o600});
  return rows;
}

if (process.argv[1]===fileURLToPath(import.meta.url)) {
  const [catalog,output,...args]=process.argv.slice(2);
  if (!catalog || !output || !args.length || args.length%2)
    throw Error('Expected reviewed.json NEW-directory video list [video list ...]');
  const pairs=Array.from({length:args.length/2},(_,i)=>args.slice(i*2,i*2+2));
  const rows=await previewRosters(readReviewedCatalog(catalog),pairs,resolve(output));
  console.table(rows);
  if (rows.some(r=>r.error)) process.exitCode=1;
}
