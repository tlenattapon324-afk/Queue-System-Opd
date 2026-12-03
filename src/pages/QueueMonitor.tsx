import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getDisplayConfigs, openDisplay } from '../lib/api'
import './QueueMonitor.css'

export default function QueueMonitorPage() {
  const navigate = useNavigate()
  const [displayConfigs, setDisplayConfigs] = useState<DisplayConfigItem[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState(() => localStorage.getItem('qm_selected_display') || '')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    getDisplayConfigs().then(configs => {
      setDisplayConfigs(configs)
      setLoading(false)
      // ถ้าจอที่เคยเลือกไว้ถูกลบไปแล้ว หรือยังไม่เคยเลือก — ใช้จอแรกในรายการแทน
      setSelectedId(prev => (prev && configs.some(c => c.id === prev)) ? prev : (configs[0]?.id || ''))
    })
  }, [])

  useEffect(() => {
    if (selectedId) localStorage.setItem('qm_selected_display', selectedId)
  }, [selectedId])

  const selected = displayConfigs.find(c => c.id === selectedId)

  return (
    <div className="qm-bg">
      <header className="qm-topbar">
        <button className="qm-back-btn" onClick={() => window.history.length > 1 ? navigate(-1) : navigate('/main')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M19 12H5M5 12l7-7M5 12l7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          กลับ
        </button>

        <div className="qm-title-wrap">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <rect x="2" y="4" width="20" height="14" rx="2" stroke="#0D47A1" strokeWidth="2" />
            <path d="M8 20h8M12 18v2" stroke="#0D47A1" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <h1 className="qm-title">มอนิเตอร์จอแสดงคิว</h1>
        </div>

        <select
          className="qm-select"
          value={selectedId}
          onChange={e => setSelectedId(e.target.value)}
          disabled={displayConfigs.length === 0}
        >
          {displayConfigs.length === 0 && <option value="">— ไม่มีจอแสดงคิว —</option>}
          {displayConfigs.map(c => (
            <option key={c.id} value={c.id}>
              {c.name}{c.channels?.length ? ` (${c.channels.length} ช่อง)` : ''}
            </option>
          ))}
        </select>

        <button className="qm-btn" onClick={() => setRefreshKey(k => k + 1)} disabled={!selectedId} title="รีเฟรชจอ">
          ↻ รีเฟรช
        </button>
        <button className="qm-btn" onClick={() => selected && openDisplay(selected)} disabled={!selected} title="เปิดจอนี้แบบเต็มจอในแท็บใหม่">
          ⛶ เปิดเต็มจอ
        </button>
      </header>

      <div className="qm-body">
        {loading ? (
          <div className="qm-empty">กำลังโหลด...</div>
        ) : !selectedId ? (
          <div className="qm-empty">
            ยังไม่มีจอแสดงคิวให้มอนิเตอร์ —{' '}
            <span className="qm-link" onClick={() => navigate('/display-configs')}>สร้างจอแสดงคิวก่อน</span>
          </div>
        ) : (
          <iframe
            key={`${selectedId}-${refreshKey}`}
            className="qm-iframe"
            title="มอนิเตอร์จอแสดงคิว"
            src={`/#/display?id=${selectedId}`}
          />
        )}
      </div>
    </div>
  )
}
