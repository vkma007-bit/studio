import type { ImagePlaceholder } from './placeholder-images';

export type VoterStatus = "Not Contacted" | "Contacted" | "Supportive";

export type Voter = {
  id: string;
  name: string;
  age: number;
  gender: "Male" | "Female" | "Other";
  address: string;
  phone: string;
  assignedAgentId?: string;
  status: VoterStatus;
  avatar: ImagePlaceholder;
};

export type Agent = {
  id: string;
  name: string;
};
