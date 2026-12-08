import React, { useState } from 'react';
import api from '../../services/api';
import { alertRowKey, formatAlertTimestamp } from '../../utils/dashboardData';

export default function AlertsFeed({ alerts, onUpdate }) {
  const [openOnly, setOpenOnly] = useState(false);
  const [error, setError] = useState('');
  async function acknowledge(id) {
    try {
      const response = await api.patch('/alerts/' + encodeURIComponent(id) + '/acknowledge');
      onUpdate(response.data.data);
      setError('');
    } catch { setError('Acknowledgment failed. Please retry.'); }
  }
  const rows = alerts.filter(row => !openOnly || !row.acknowledgedAt);
  return <section className="monitor-instrument"><header><h3>Alert history</h3>
    <label><input type="checkbox" checked={openOnly} onChange={e=>setOpenOnly(e.target.checked)}/> Unacknowledged only</label></header>
    {error && <p role="alert">{error}</p>}
    {rows.length ? <div className="overflow-x-auto"><table><thead><tr>{['Time','Rule or node','Device','Value','Status','Action'].map(name=><th key={name}>{name}</th>)}</tr></thead>
    <tbody>{rows.map((row,index)=><tr key={alertRowKey(row,index)}><td>{formatAlertTimestamp(row)}</td>
    <td>{row.ruleName || row.nodeId || row.message}</td><td>{row.deviceId}</td><td>{String(row.observedValue ?? row.triggerValue ?? '—')}</td>
    <td>{row.deliveryStatus || row.status} {row.acknowledgedAt && '· Acknowledged'}</td><td>{!row.acknowledgedAt && (row.alertId ? <button onClick={()=>acknowledge(row.alertId)}>Acknowledge</button> : 'Unavailable')}</td></tr>)}</tbody></table></div>
    : <p>{openOnly?'No unacknowledged alerts.':'No alerts recorded.'}</p>}</section>;
}
