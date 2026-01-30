export type VoterStatus = 
  | "New"
  | "Identified"
  | "Not Contacted"
  | "Contacted Once"
  | "Contacted Twice"
  | "Contacted Thrice"
  | "Supportive"
  | "Not Supportive"
  | "Coordination needed on the polling day"
  | "Polling Completed"
  | "Absent vote";

export type Voter = {
  id: string;
  epicId: string;
  partNo: string;
  serialNo: string;
  name: string;
  fatherName: string;
  gender: 'Male' | 'Female' | 'Other';
  address?: string;
  fullAddress?: string;
  phone?: string;
  age: number;
  assignedAgentId?: string;
  status: VoterStatus;
  photoUrl?: string;
  pollingStationName?: string;
  pollingStationAddress?: string;
  notes?: string;
  identifiedByAgentId?: string;
};

export type Agent = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  managerId?: string;
  deactivated?: boolean;
  deviceId?: string;
  deviceLockActive?: boolean;
  requiresPasswordChange?: boolean;
  photoUrl?: string;
  canViewDirectory?: boolean;
  theme?: 'light' | 'dark';
};
