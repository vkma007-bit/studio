'use client';

export type VoterStatus =
  | "New"
  | "Identified"
  | "Not Contacted"
  | "Contacted Once"
  | "Contacted Twice"
  | "Contacted Thrice"
  | "Supportive"
  | "Not Supportive"
  | "Absent Vote"
  | "Ready for Vote"
  | "Polling Completed";

export type VoterSubStatus = "Coordination needed" | "Coordination not needed";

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
  subStatus?: VoterSubStatus;
  photoUrl?: string;
  pollingStationName?: string;
  pollingStationAddress?: string;
  notes?: string;
  identifiedByAgentId?: string;
  division?: string;
  landmark?: string;
  community?: string;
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
  theme?: 'light' | 'dark' | 'system';
};
