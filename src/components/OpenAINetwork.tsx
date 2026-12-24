import { useEffect, useMemo, useState } from "react";
import { formatCurrency } from "../utils";
type Record = {candidateId:string;candidate:string;state:string;party:string;committeeId:string;committee:string;direction:"support"|"oppose";date:string|null;amount:number;url:string;fileNumber:string;imageNumber:string};
type Dataset = {bulkDate:string;rows:Record[]};
export function OpenAINetwork() {
  const [data,setData]=useState<Dataset|null>(null);
  const [error,setError]=useState(false);
  const [query,setQuery]=useState("");
  useEffect(()=>{fetch("/data/openai-network-ie.json?v=20261223").then(r=>{if(!r.ok)throw Error();return r.json()}).then(setData).catch(()=>setError(true))},[]);
  const groups=useMemo(()=>{
    const m=new Map<string,{candidate:string;candidateId:string;state:string;party:string;committee:string;support:number;oppose:number;rows:Record[]}>();
    for(const r of data?.rows??[]){
      const key=r.candidateId+"-"+r.committeeId;
      const g=m.get(key)??{candidate:r.candidate,candidateId:r.candidateId,state:r.state,party:r.party,committee:r.committee,support:0,oppose:0,rows:[]};
      g[r.direction]+=r.amount;g.rows.push(r);m.set(key,g);
    } return [...m.values()].filter(g=>[g.candidate,g.candidateId,g.state,g.committee].join(" ").toLowerCase().includes(query.toLowerCase().trim())).sort((a,b)=>b.support+b.oppose-a.support-a.oppose);
  },[data,query]);
  return <section>
    <div className="context-banner"><div><strong>Independent spending by committees that received Leading the Future contributions.</strong> The FEC reports <a href="https://www.fec.gov/data/committee/C00923417/?cycle=2026" target="_blank" rel="noreferrer">Think Big</a> independent expenditures of $18,787,298.15 and <a href="https://www.fec.gov/data/committee/C00916692/?cycle=2026" target="_blank" rel="noreferrer">American Mission</a> of $16,313,398.24 through Nov. 23, 2026. Leading the Future's filings show $5 million to each on <a href="https://docquery.fec.gov/pdf/490/202601309794816490/202601309794816490.pdf#page=15" target="_blank" rel="noreferrer">Dec. 15, 2025</a> and <a href="https://docquery.fec.gov/pdf/930/202604159857267930/202604159857267930.pdf#page=13" target="_blank" rel="noreferrer">Feb. 24, 2026</a>. These committees also receive funds from other sources; no specific expenditure is attributable to OpenAI or its employees. Never add these amounts to direct candidate receipts.</div></div>
    <div className="context-banner"><div>The FEC {data?.bulkDate ?? "2026-12-20"} candidate-linked Schedule E bulk snapshot includes {data?.rows.length ?? "…"} non-memo rows totaling {formatCurrency(data?.rows.reduce((n,r)=>n+r.amount,0)??0)}. This is a partial itemization, not a reconciliation to the latest committee summaries; 24/48-hour notices are not added to avoid duplicates. Click a row's disclosure details for source filings.</div></div>
    <div className="toolbar"><input type="search" className="search-input" aria-label="Search independent expenditure candidates" placeholder="Search candidate, state or committee…" value={query} onChange={e=>setQuery(e.target.value)}/></div>
    {error ? <p>Unable to load the independent expenditure snapshot.</p> : !data ? <p>Loading FEC records…</p> :
      <div className="table-wrap"><table className="ledger-table"><thead><tr><th>Candidate</th><th>Spending committee</th><th className="num">Support</th><th className="num">Oppose</th><th>Filings</th></tr></thead><tbody>{groups.map(g=><tr key={g.candidateId+"-"+g.committee} style={{cursor:"default"}}><td>{g.candidate} · {g.party}-{g.state}<div className="table-sub">{g.candidateId}</div></td><td>{g.committee}</td><td className="num">{formatCurrency(g.support)}</td><td className="num">{formatCurrency(g.oppose)}</td><td><details><summary>{g.rows.length} source record(s)</summary>{g.rows.map((r,i)=><div key={r.url+i} style={{margin:"6px 0"}}>{r.date||"Date not reported"} · {r.direction} · {formatCurrency(r.amount)} · <a href={r.url} target="_blank" rel="noreferrer">FEC filing</a></div>)}</details></td></tr>)}</tbody></table></div>}
  </section>
}
