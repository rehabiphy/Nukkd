import { STATUSES } from '../format.js';

export default function StatusPill({ status }) {
  const info = STATUSES[status] || { label: status, tone: 'neutral' };
  return <span className={`pill ${info.tone}`}>{info.label}</span>;
}
