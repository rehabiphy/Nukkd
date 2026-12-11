import { STATUSES } from '../format.js';
import { STATUS_PILLS } from '../labels.js';

export default function StatusPill({ status }) {
  const info = STATUSES[status] || STATUS_PILLS[status] || { label: status, tone: 'neutral' };
  return <span className={`pill ${info.tone}`}>{info.label}</span>;
}
