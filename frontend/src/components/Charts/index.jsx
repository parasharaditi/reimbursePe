import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LineChart,
  Line,
  ResponsiveContainer,
} from 'recharts';
import { formatCurrency } from '../../utils/formatCurrency';

export const ClaimsByTypeChart = ({ data = [] }) => {
  const chartData = data.map((d) => ({
    type: d._id,
    Claimed: d.totalClaimed,
    Approved: d.totalApproved,
    Count: d.count,
  }));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="type" />
        <YAxis tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
        <Tooltip formatter={(v) => formatCurrency(v)} />
        <Legend />
        <Bar dataKey="Claimed" fill="#93c5fd" />
        <Bar dataKey="Approved" fill="#34d399" />
      </BarChart>
    </ResponsiveContainer>
  );
};

export const SettledOverTimeChart = ({ data = [] }) => {
  const chartData = data.map((d) => ({
    month: d._id,
    Settled: d.totalApproved,
    Claims: d.count,
  }));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="month" />
        <YAxis tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
        <Tooltip formatter={(v, name) => (name === 'Settled' ? formatCurrency(v) : v)} />
        <Legend />
        <Line type="monotone" dataKey="Settled" stroke="#3b82f6" strokeWidth={2} dot />
        <Line type="monotone" dataKey="Claims" stroke="#f59e0b" strokeWidth={2} dot />
      </LineChart>
    </ResponsiveContainer>
  );
};
