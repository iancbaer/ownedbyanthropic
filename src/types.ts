export type PartyCode = "DEM" | "REP" | "IND" | "OTHER";
export type TabKey =
  | "combined"
  | "anthropac"
  | "openai"
  | "donors"
  | "superpac"
  | "committees"
  | "california"
  | "methodology";
export type ViewMode = "grid" | "table";

export interface Transaction {
  channel: "anthropac" | "employee" | "openai_employee" | "superpac" | "linked_ie" | "broad_ie";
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
  slug: string;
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
  openaiDirect?: number;
  openaiEmployeeDonorCount?: number;
  employeeDonorCount: number;
  linkedPacSupport?: number;
  linkedPacOppose?: number;
  broadPacSupport?: number;
  broadPacOppose?: number;
  superPacSupport: number;
  superPacOppose: number;
  directCombined: number;
  superPacTotal: number;
  latestDate: string;
  transactions: Transaction[];
}

export interface DonorRecipientSummary {
  name: string;
  category: "Candidate" | "Super PAC" | "Party / JFC" | "AnthroPAC";
  amount: number;
  politicianId: string | null;
  politicianSlug?: string | null;
  committeeId: string;
}

export interface DonorTransaction {
  date: string;
  amount: number;
  category: "Candidate" | "Super PAC" | "Party / JFC" | "AnthroPAC";
  recipientName: string;
  recipientCommitteeId: string;
  recipientCommitteeName: string;
  politicianId: string | null;
  politicianSlug?: string | null;
  transactionType: string;
  reportType: string;
  fileNumber: string;
  imageNumber: string;
  fecPdfUrl: string;
}

export interface EmployeeDonor {
  id: string;
  slug: string;
  name: string;
  occupation: string;
  employer: string;
  company?: "OpenAI" | "Anthropic";
  location: string;
  total: number;
  toCandidates: number;
  toSuperPacs: number;
  toPartyJfc: number;
  toAnthroPac: number;
  candidatesCount: number;
  txnCount: number;
  latestDate: string;
  topRecipients: DonorRecipientSummary[];
  transactions: DonorTransaction[];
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
  combinedPoliticiansCount: number;
  combinedPoliticiansTotal: number;
  combinedDemTotal: number;
  combinedRepTotal: number;
  combinedIndTotal: number;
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
  topEmployeeDonorsCount: number;
  topEmployeeDonorsTotal: number;
  topEmployeeDonorsSuperPacsTotal: number;
  topEmployeeDonorsPartyJfcTotal: number;
  topEmployeeDonorsAnthroPacTotal: number;
}

export interface DisclosureDataset {
  meta: {
    generatedAt: string;
    cycle: string;
    fecBulkDate: string;
    anthropacCoverage: string;
    committees: CommitteeMeta[];
    summary: SummaryStats;
    linkedPACs?: {sourceDate:string;candidatesCount:number;directCount:number;relatedIECount:number;broaderIECount:number};
    openai?: {
      retrievedAt: string;
      maxReceiptDate: string;
      apiRows: number;
      receiptsCount: number;
      candidateCount: number;
      donorCount: number;
      candidateTotal: number;
      donorTotal: number;
      superPacTotal: number;
      partyJfcTotal: number;
      crossSourceDuplicates: number;
      otherReportedReceipts: { name: string; employer: string; date: string; amount: number; committee: string; committeeId: string; line: string; url: string }[];
    };
  };
  politicians: Politician[];
  partyCaucusCommittees: PartyCaucusCommittee[];
  employeeDonors: EmployeeDonor[];
  openaiDonors?: EmployeeDonor[];
}
