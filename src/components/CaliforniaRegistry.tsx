import { useEffect, useMemo, useState } from "react";
import { formatCurrency } from "../utils";
type Receipt={company:"Anthropic"|"OpenAI";kind:string;contributor:string;employer:string|null;date:string;amount:number;recipient:string;committee:string;committeeId:string;office:string|null;district:string|null;types:string[];source:string};
type Data={dataDate:string;retrievedAt:string;records:Receipt[];corporateNonCandidate:Receipt[];stats:Record<string,{records:number;recipients:number;corporate:number;personal:number}>};
export function CaliforniaRegistry(){
  const [data,setData]=useState<Data|null>(null),[error,setError]=useState(false),[query,setQuery]=useState(""),[company,setCompany]=useState("ALL"),[kind,setKind]=useState("ALL");
  useEffect(()=>{fetch("/data/california-receipts.json?v=20261223").then(r=>{if(!r.ok)throw Error();return r.json()}).then(setData).catch(()=>setError(true))},[]);
  const groups=useMemo(()=>{
    const map=new Map<string,{name:string;office:string;corporate:number;anthropic:number;openai:number;rows:Receipt[]}>();
    for(const r of data?.records??[]){
      if(company!=="ALL"&&r.company!==company)continue;
      if(kind!=="ALL"&&r.kind!==kind)continue;
      if(![r.recipient,r.contributor,r.office,r.committee,r.committeeId].join(" ").toLowerCase().includes(query.trim().toLowerCase()))continue;
      const key=r.recipient+"|"+r.office;const g=map.get(key)??{name:r.recipient,office:r.office??"",corporate:0,anthropic:0,openai:0,rows:[]};
      if(r.kind==="Corporate")g.corporate+=r.amount;else if(r.company==="Anthropic")g.anthropic+=r.amount;else g.openai+=r.amount;
      g.rows.push(r);map.set(key,g);
    }
    return [...map.values()].sort((a,b)=>b.corporate+b.anthropic+b.openai-a.corporate-a.anthropic-a.openai);
  },[data,query,company,kind]);
  return <section>
    <div className="context-banner"><div><strong>California state-level political disclosures (separate from federal totals).</strong> California's Secretary of State <a href="https://powersearch.sos.ca.gov/advanced.php" target="_blank" rel="noreferrer">Power Search</a> 2025–2026 cycle exports for Anthropic and OpenAI, current through {data?.dataDate??"2026-12-10"}. We include identified cash contributions to state candidate committees and distinguish direct corporate from employer-reported personal giving. Because the search export lacks unique transaction IDs, matching donor/committee/date/amount signatures are conservatively collapsed (including late-report duplicates). Figures reflect this selected snapshot, not a complete audited total; state and federal figures are never combined.</div></div>
    {error?<p>Unable to load state disclosures.</p>:!data?<p>Loading California records…</p>:<>
      <div className="context-banner"><div><strong>Selected state candidate receipts:</strong> Anthropic direct corporate {formatCurrency(data.stats.Anthropic.corporate)} · Anthropic employer-reported personal {formatCurrency(data.stats.Anthropic.personal)} · OpenAI employer-reported personal {formatCurrency(data.stats.OpenAI.personal)}. No OpenAI corporate candidate receipt in these selected rows.</div></div>
      <div className="toolbar"><div className="toolbar-left"><input type="search" className="search-input" aria-label="Search California candidates" placeholder="Search candidate, donor or committee…" value={query} onChange={e=>setQuery(e.target.value)}/><select className="select-input" aria-label="Filter California company" value={company} onChange={e=>setCompany(e.target.value)}><option value="ALL">Both companies</option><option>Anthropic</option><option>OpenAI</option></select><select className="select-input" aria-label="Filter California funding type" value={kind} onChange={e=>setKind(e.target.value)}><option value="ALL">All direct receipts</option><option>Corporate</option><option>Employer-reported personal</option></select></div></div>
      <p className="results-bar">Showing {groups.length} candidate / office records.</p>
      <div className="table-wrap"><table className="ledger-table"><thead><tr><th>Candidate</th><th>Office</th><th className="num">Corporate</th><th className="num">Anthropic personal</th><th className="num">OpenAI personal</th><th>Reported receipts</th></tr></thead><tbody>{groups.map(g=><tr key={g.name+"|"+g.office} style={{cursor:"default"}}><td>{g.name}</td><td>{g.office}</td><td className="num">{formatCurrency(g.corporate)}</td><td className="num">{formatCurrency(g.anthropic)}</td><td className="num">{formatCurrency(g.openai)}</td><td><details><summary>{g.rows.length} selected receipt(s)</summary>{g.rows.map((r,i)=><p key={i}>{r.date} · {r.contributor} ({r.kind}) · {formatCurrency(r.amount)} · {r.committee} · <a href={r.source} target="_blank" rel="noreferrer">Committee records</a></p>)}</details></td></tr>)}</tbody></table></div>
      <h2 className="section-heading" style={{marginTop:24}}>Other reported corporate receipts — not politicians</h2>
      <p>Party, ballot and other committee receipts are shown separately. They are not added to the state candidate table.</p>
      <div className="table-wrap"><table className="ledger-table"><thead><tr><th>Company</th><th>Recipient committee</th><th>Date</th><th className="num">Amount</th><th>Source</th></tr></thead><tbody>{data.corporateNonCandidate.map((r,i)=><tr key={i} style={{cursor:"default"}}><td>{r.company}</td><td>{r.recipient}</td><td>{r.date}</td><td className="num">{formatCurrency(r.amount)}</td><td><a href={r.source} target="_blank" rel="noreferrer">Committee records</a></td></tr>)}</tbody></table></div>
    </>}
  </section>
}
