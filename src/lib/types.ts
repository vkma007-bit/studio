export type VoterStatus = "Not Contacted" | "Contacted" | "Supportive";

export type Voter = {
  id: string;
  partNo: string;
  serialNo: string;
  name: string;
  fatherName: string;
  gender: 'Male' | 'Female' | 'Other';
  address: string;
  phone: string;
  age: number;
  assignedAgentId?: string;
  status: VoterStatus;
  photoUrl?: string;
  pollingStationName?: string;
  pollingStationAddress?: string;
};

export type Agent = {
  id: string;
  name: string;
  email: string;
  phone?: string;
};
