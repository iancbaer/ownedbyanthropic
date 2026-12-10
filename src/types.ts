export type PartyCode = "DEM" | "REP" | "IND" | "OTHER";
export type TabKey = "anthropac" | "employees" | "superpac" | "committees" | "methodology";
export type ViewMode = "grid" | "table";

export interface Transaction {
  channel: "anthropac" | "employee" | "superpac";
  subChannel: string;
  supportOppose?: "support" | "oppose";
  date: string;
  amount: number;
  sourceCommitteeId?: string;
  sourceCommitteeName?: string;
  recipientCommitteeId?: string;
  recipientCommitteeName?: string;
  donorName?: string;
  donorEmployer?: string;
  donorOccupation?: string;
  payee?: string;
  purpose?: string;
  transactionType: string;
  reportType: string;
  fileNumber: string;
  imageNumber: string;
  fecPdfUrl: string;
}

export interface Politician {
  id: string;
  fecIds: string[];
  bioguide: string | null;
  opensecrets: string | null;
  wikipedia: string | null;
  name: string;
  party: PartyCode;
  state: string;
  office: string; // 'S' | 'H' | 'P'
  district: string;
  incumbent: boolean;
  formerMember: boolean;
  photoUrl: string | null;
  anthropacDirect: number;
  anthropacPrincipal: number;
  anthropacLeadership: number;
  employeeDirect: number;
  employeeDonorCount: number;
  superPacSupport: number;
  superPacOppose: number;
  directCombined: number;
  superPacTotal: number;
  latestDate: string;
  transactions: Transaction[];
}

export interface PartyCaucusCommittee {
  id: string;
  name: string;
  fecName: string;
  party: PartyCode;
  category: string;
  total: number;
  transactions: Transaction[];
}

export interface CommitteeMeta {
  id: string;
  name: string;
  role: string;
  fecUrl: string;
  registered?: string;
  totalReceipts: number;
  totalDisbursements: number;
}

export interface SummaryStats {
  anthropacPoliticiansCount: number;
  anthropacPoliticiansTotal: number;
  anthropacPrincipalTotal: number;
  anthropacLeadershipTotal: number;
  anthropacPartyCaucusCount: number;
  anthropacPartyCaucusTotal: number;
  anthropacDemTotal: number;
  anthropacRepTotal: number;
  anthropacIndTotal: number;
  employeePoliticiansCount: number;
  employeePoliticiansTotal: number;
  employeeDonorsCount: number;
  employeeTxnsCount: number;
  employeeDemTotal: number;
  employeeRepTotal: number;
  employeeIndTotal: number;
  superPacCandidatesCount: number;
  superPacSupportTotal: number;
  superPacOpposeTotal: number;
  superPacCombinedTotal: number;
}

export interface DisclosureDataset {
  meta: {
    generatedAt: string;
    cycle: string;
    fecBulkDate: string;
    anthropacCoverage: string;
    committees: CommitteeMeta[];
    summary: SummaryStats;
  };
  politicians: Politician[];
  partyCaucusCommittees: PartyCaucusCommittee[];
}
