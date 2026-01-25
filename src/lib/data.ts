import { PlaceHolderImages } from './placeholder-images';
import type { Agent, Voter } from './types';

const agents: Agent[] = [
  { id: '1', name: 'Alice Johnson' },
  { id: '2', name: 'Bob Williams' },
];

const voters: Voter[] = [
  {
    id: 'voter-01',
    name: 'John Smith',
    age: 45,
    gender: 'Male',
    address: '123 Main St, Anytown, USA 12345',
    phone: '555-0101',
    assignedAgentId: '1',
    status: 'Contacted',
    avatar: PlaceHolderImages[0],
  },
  {
    id: 'voter-02',
    name: 'Jane Doe',
    age: 32,
    gender: 'Female',
    address: '456 Oak Ave, Anytown, USA 12345',
    phone: '555-0102',
    assignedAgentId: '1',
    status: 'Supportive',
    avatar: PlaceHolderImages[1],
  },
  {
    id: 'voter-03',
    name: 'Peter Jones',
    age: 67,
    gender: 'Male',
    address: '789 Pine Ln, Anytown, USA 12345',
    phone: '555-0103',
    assignedAgentId: '2',
    status: 'Not Contacted',
    avatar: PlaceHolderImages[2],
  },
  {
    id: 'voter-04',
    name: 'Mary Garcia',
    age: 51,
    gender: 'Female',
    address: '101 Maple Dr, Anytown, USA 12345',
    phone: '555-0104',
    assignedAgentId: '2',
    status: 'Contacted',
    avatar: PlaceHolderImages[3],
  },
  {
    id: 'voter-05',
    name: 'David Miller',
    age: 28,
    gender: 'Male',
    address: '212 Birch Rd, Anytown, USA 12345',
    phone: '555-0105',
    assignedAgentId: '1',
    status: 'Not Contacted',
    avatar: PlaceHolderImages[4],
  },
  {
    id: 'voter-06',
    name: 'Linda Rodriguez',
    age: 42,
    gender: 'Female',
    address: '333 Cedar Ct, Anytown, USA 12345',
    phone: '555-0106',
    status: 'Not Contacted',
    avatar: PlaceHolderImages[5],
  },
  {
    id: 'voter-07',
    name: 'James Wilson',
    age: 38,
    gender: 'Male',
    address: '444 Elm St, Anytown, USA 12345',
    phone: '555-0107',
    assignedAgentId: '2',
    status: 'Supportive',
    avatar: PlaceHolderImages[6],
  },
  {
    id: 'voter-08',
    name: 'Patricia Martinez',
    age: 72,
    gender: 'Female',
    address: '555 Spruce Way, Anytown, USA 12345',
    phone: '555-0108',
    status: 'Not Contacted',
    avatar: PlaceHolderImages[7],
  },
  {
    id: 'voter-09',
    name: 'Robert Anderson',
    age: 22,
    gender: 'Male',
    address: '666 Willow Ave, Anytown, USA 12345',
    phone: '555-0109',
    status: 'Not Contacted',
    avatar: PlaceHolderImages[8],
  },
  {
    id: 'voter-10',
    name: 'Jennifer Taylor',
    age: 35,
    gender: 'Female',
    address: '777 Poplar Pl, Anytown, USA 12345',
    phone: '555-0110',
    assignedAgentId: '1',
    status: 'Not Contacted',
    avatar: PlaceHolderImages[9],
  },
  {
    id: 'voter-11',
    name: 'Michael Thomas',
    age: 55,
    gender: 'Male',
    address: '888 Aspen Cir, Anytown, USA 12345',
    phone: '555-0111',
    assignedAgentId: '2',
    status: 'Not Contacted',
    avatar: PlaceHolderImages[10],
  },
  {
    id: 'voter-12',
    name: 'Elizabeth Hernandez',
    age: 29,
    gender: 'Female',
    address: '999 Redwood Blvd, Anytown, USA 12345',
    phone: '555-0112',
    status: 'Not Contacted',
    avatar: PlaceHolderImages[11],
  },
];

// Simulate API calls
export async function getVoters(): Promise<Voter[]> {
  return Promise.resolve(voters);
}

export async function getAgents(): Promise<Agent[]> {
  return Promise.resolve(agents);
}

export async function getAgentById(id: string): Promise<Agent | undefined> {
  return Promise.resolve(agents.find((agent) => agent.id === id));
}

export async function getVotersByAgent(agentId: string): Promise<Voter[]> {
  return Promise.resolve(voters.filter((voter) => voter.assignedAgentId === agentId));
}
