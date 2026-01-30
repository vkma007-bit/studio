'use client';
import { useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { Agent, Voter, VoterStatus } from '@/lib/types';
import { collection, query } from 'firebase/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useRouter } from 'next/navigation';
import { BarChart, PieChart, Users, UserCheck, UserX, TrendingUp } from 'lucide-react';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from '@/components/ui/chart';
import {
  Bar,
  BarChart as RechartsBarChart,
  Pie,
  PieChart as RechartsPieChart,
  XAxis,
  YAxis,
  Cell,
  Tooltip,
} from 'recharts';

const STATUS_COLORS: { [key in VoterStatus]: string } = {
  "New": "hsl(var(--chart-1))",
  "Identified": "hsl(var(--chart-2))",
  "Not Contacted": "hsl(var(--chart-3))",
  "Contacted Once": "hsl(var(--chart-4))",
  "Contacted Twice": "hsl(var(--chart-4))",
  "Contacted Thrice": "hsl(var(--chart-4))",
  "Supportive": "hsl(var(--chart-5))",
  "Not Supportive": "hsl(var(--destructive))",
  "Coordination needed on the polling day": "hsl(var(--accent))",
  "Polling Completed": "hsl(var(--primary))",
  "Absent vote": "hsl(var(--muted-foreground))",
};


export default function AnalyticsPage() {
  const { role, agentProfile, isRoleLoading } = useAuthRole();
  const router = useRouter();
  const firestore = useFirestore();

  const allowedRoles = ['admin', 'superadmin'];

  useEffect(() => {
    if (isRoleLoading) return;
    if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
    } else if (!role || !allowedRoles.includes(role)) {
      router.push('/my-voters');
    }
  }, [role, agentProfile, isRoleLoading, router]);

  const votersQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'voters')) : null, [firestore]);
  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  const agentsQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'agents')) : null, [firestore]);
  const { data: agents, isLoading: agentsLoading } = useCollection<Agent>(agentsQuery);

  const analyticsData = useMemo(() => {
    if (!voters || !agents) return null;

    const totalVoters = voters.length;
    const totalAgents = agents.length;
    const supportiveVoters = voters.filter(v => v.status === 'Supportive').length;
    const notSupportiveVoters = voters.filter(v => v.status === 'Not Supportive').length;
    const identifiedVoters = voters.filter(v => v.status === 'Identified').length;

    const statusDistribution = voters.reduce((acc, voter) => {
      const status = voter.status || 'New';
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {} as Record<VoterStatus, number>);

    const statusChartData = Object.entries(statusDistribution)
        .map(([name, value]) => ({ name, value, fill: STATUS_COLORS[name as VoterStatus] || 'hsl(var(--muted))' }))
        .sort((a,b) => b.value - a.value);

    const votersPerAgent = agents.map(agent => ({
      name: agent.name.split(' ')[0], // Use first name for brevity
      voters: voters.filter(v => v.assignedAgentId === agent.id).length,
    })).sort((a,b) => b.voters - a.voters).slice(0, 10); // Top 10 agents

    return {
      totalVoters,
      totalAgents,
      supportiveVoters,
      notSupportiveVoters,
      identifiedVoters,
      statusChartData,
      votersPerAgent,
    };
  }, [voters, agents]);

  if (isRoleLoading || votersLoading || agentsLoading || !role || !allowedRoles.includes(role)) {
    return <div className="flex items-center justify-center h-screen">Loading analytics...</div>;
  }

  if (!analyticsData) {
     return <div className="flex items-center justify-center h-screen">No data available for analytics.</div>;
  }
  
  const chartConfig = analyticsData.statusChartData.reduce((acc, item) => {
      acc[item.name] = { label: item.name, color: item.fill };
      return acc;
  }, {} as any);

  const votersPerAgentConfig = {
      voters: {
          label: "Voters",
          color: "hsl(var(--chart-1))",
      },
  } as const;

  return (
    <div className="container mx-auto p-4 md:p-8 space-y-8">
      <div className="flex justify-between items-center mb-8 gap-4 flex-wrap">
        <h1 className="text-3xl md:text-4xl font-headline font-bold text-foreground">
          Analytics Dashboard
        </h1>
        <p className="text-muted-foreground">An overview of your campaign's performance.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Voters</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analyticsData.totalVoters}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Agents</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analyticsData.totalAgents}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Supportive</CardTitle>
            <UserCheck className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analyticsData.supportiveVoters}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Not Supportive</CardTitle>
            <UserX className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analyticsData.notSupportiveVoters}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Identified</CardTitle>
            <TrendingUp className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analyticsData.identifiedVoters}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader>
            <div className='flex items-center gap-3'>
              <BarChart className="h-6 w-6 text-primary" />
              <div>
                <CardTitle>Voter Assignments</CardTitle>
                <CardDescription>Top 10 agents by number of assigned voters.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <ChartContainer config={votersPerAgentConfig} className="h-[300px] w-full">
              <RechartsBarChart
                accessibilityLayer
                data={analyticsData.votersPerAgent}
                margin={{ top: 20, right: 20, bottom: 20, left: 0 }}
              >
                <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis />
                <Tooltip
                  cursor={false}
                  content={<ChartTooltipContent indicator="dot" />}
                />
                <Bar dataKey="voters" fill="var(--color-voters)" radius={4} />
              </RechartsBarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
             <div className='flex items-center gap-3'>
              <PieChart className="h-6 w-6 text-primary" />
              <div>
                <CardTitle>Voter Status Distribution</CardTitle>
                <CardDescription>A breakdown of all voters by their current status.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-[300px] w-full">
              <RechartsPieChart>
                <Tooltip content={<ChartTooltipContent hideLabel />} />
                <Pie
                  data={analyticsData.statusChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  labelLine={false}
                  label={({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
                      const RADIAN = Math.PI / 180;
                      const radius = innerRadius + (outerRadius - innerRadius) * 1.1;
                      const x = cx + radius * Math.cos(-midAngle * RADIAN);
                      const y = cy + radius * Math.sin(-midAngle * RADIAN);
                      return (percent > 0.05) ? (
                          <text x={x} y={y} fill="currentColor" textAnchor={x > cx ? 'start' : 'end'} dominantBaseline="central" className="text-xs">
                              {`%d(percent * 100).toFixed(0)%`}
                          </text>
                      ) : null;
                  }}
                >
                  {analyticsData.statusChartData.map((entry, index) => (
                    <Cell key={`cell-%dindex`} fill={entry.fill} />
                  ))}
                </Pie>
                <ChartLegend
                  content={<ChartLegendContent nameKey="name" />}
                  wrapperStyle={{fontSize: '12px'}}
                />
              </RechartsPieChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
