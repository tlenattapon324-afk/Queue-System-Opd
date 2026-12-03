import { useState, useEffect, useRef } from 'react'
import {
  onDisplayConfig, onQueueCalled, onQueueStatusChanged, onQueueAudio, onQueueClear, onQueueFilterSync, updateDisplayConfig,
  getSystemFonts, getServicePoints, getCallsToday, getQueueList, getLabXray,
  getQDDefaultConfig, saveQDDefaultConfig, getTTSVoices, getDisplayConfigById, updateDisplayConfigItem,
  getDisplayQDConfig, saveDisplayQDConfig, previewServerTTS, prewarmTTS, getDisplayFilterSync,
  type CallEntry
} from '../lib/api'

interface LabXrayPendingItem {
  vn: string
  queueNo: string
  servicePoint: string
  queueName: string
  roomKey: string
}
import './QueueDisplay.css'

interface QDConfig {
  title: string
  // Layout variant
  layout: 'table' | 'callboard' | 'vertical'
  // ตาราง layout เท่านั้น — แยกคอลัมน์ "หมายเลขที่เรียก" เป็นคิวนัด / คิวไม่นัด (walk-in) ตาม
  // visit_type ของคิวที่เรียก แต่ละฝั่งจำค่าล่าสุดของตัวเองแยกกัน ไม่ทับกัน
  splitVisitType: boolean
  showUpcoming: boolean
  upcomingCount: number
  cbFontSize1: number // ขนาดตัวอักษร ส่วนที่ 1 (บล็อกคิวปัจจุบัน)
  cbFontSize2: number // ขนาดตัวอักษร ส่วนที่ 2 (ช่องบริการ)
  cbBg1: string // สีพื้นหลัง ส่วนที่ 1
  cbBg2: string // สีพื้นหลัง ส่วนที่ 2
  cbBg2Appt: string // สีพื้นหลัง ส่วนที่ 2 ฝั่งคิวนัด (เมื่อ splitVisitType เปิด)
  cbBg2Walkin: string // สีพื้นหลัง ส่วนที่ 2 ฝั่งคิวไม่นัด (เมื่อ splitVisitType เปิด)
  cbSpFontSize2: number // ขนาดตัวอักษรกล่อง "ช่อง" ในส่วนที่ 2 (แยกจาก spFontSize ของจอตาราง)
  showCbLeft: boolean // แสดง/ซ่อนส่วนที่ 1 "คิวที่กำลังเรียก" ทั้งบล็อก (callboard layout)
  cbHeader1: string // หัวคอลัมน์ ส่วนที่ 1 (พิมพ์ข้อความเองได้)
  cbLeftSize: number // % ความกว้างของส่วนที่ 1 (ที่เหลือเป็นของส่วนที่ 2) ปรับให้สอดคล้องกับจำนวนคอลัมน์ส่วนที่ 2
  cbSpLabelFontSize: number // ขนาดตัวอักษรป้าย "ช่อง X" ในส่วนที่ 1
  cbHeaderFontSize: number // ขนาดตัวอักษรหัวคอลัมน์ (ส่วนที่ 1 และส่วนที่ 2 ใช้ร่วมกัน — ต้องอยู่ระดับเดียวกัน)
  cbHeaderHeight: number // ความสูงหัวคอลัมน์ (ส่วนที่ 1 และส่วนที่ 2 ใช้ร่วมกัน)
  upcomingQueueMode: 'slot' | 'opd' | 'cur_dep' | 'slot_cur' // ประเภทคิวที่ใช้ดึงรายการคิวถัดไป (ส่วนที่ 4)
  // Vertical layout (จอแนวตั้ง) — กล่อง "กำลังเรียก" เก็บคิวที่เรียกล่าสุดได้หลายคิวพร้อมกัน (vtCalledCount)
  // เพื่อให้คนไข้มายืนรอหน้าช่องได้ทัน ด้านล่างเป็นรายการ "คิวที่รอเรียก" ที่เลื่อนได้ ดึงจากทะเบียนคิวที่กรอง
  // (ใช้ waitingQueues ตัวเดียวกับส่วนที่ 4 ของ callboard — เคารพ filterDepts/upcomingQueueMode เดียวกัน)
  vtCalledCount: number
  vtCalledBg: string
  // สีพื้นหลังของคิวแต่ละใบ (chip) โดยเฉพาะ — แยกจาก vtCalledBg ซึ่งเป็นพื้นหลังรวมของกล่อง
  // เพื่อให้ตั้งสีให้ต่างจากพื้นกล่องได้ (เช่น กล่องสีฟ้า คิวแต่ละใบสีขาว)
  vtCalledChipBg: string
  vtCalledGap: number // ระยะห่าง (px) ระหว่างคิวแต่ละใบในกล่องคิวที่กำลังเรียก
  vtCalledColor: string
  vtCalledFontSize: number
  vtCalledCenter: boolean // จัดกลุ่มคิวที่เรียกให้อยู่กึ่งกลางกล่อง แทนการชิดซ้ายบนตามปกติ
  // ข้อความ/ขนาดตัวอักษร ที่แสดงแทนเมื่อช่องนั้นยังไม่เคยเรียกคิว (เช่น "รอเรียกคิว")
  vtEmptyDashText: string
  vtEmptyDashFontSize: number
  vtEmptyDashColor: string
  // สีขอบกล่องคิวที่กำลังเรียก — แยกเป็นค่าของตัวเอง ไม่ใช้ borderColor ส่วนกลางร่วมกับเลย์เอาต์อื่น
  // เพื่อไม่ให้การปรับที่นี่กระทบตาราง/บอร์ดเรียกคิว (ตามแนวทางเดียวกับ vtNoShowXXX ที่แยกไว้แล้ว)
  vtCalledBorderColor: string
  // กรอบรอบกล่องช่องรับยาทั้งกล่อง (หัวข้อ+คิวที่เรียก+ไม่มา รวมกัน) — แยกจาก vtCalledBorderColor
  // ซึ่งเป็นกรอบของคิวแต่ละใบ (chip) เท่านั้น
  vtChannelBorderColor: string
  vtChannelBorderWidth: number
  vtHeaderFontSize: number // ขนาดตัวอักษรหัวข้อ "ช่องรับยา X" ของแต่ละกล่องช่องบริการ
  vtHeaderHeight: number // ความสูงหัวข้อ "ช่องรับยา X" ของแต่ละกล่องช่องบริการ
  // "เรียกแล้วไม่มา" แยกต่อช่อง — อยู่ในกล่องช่องบริการเดียวกันเลย (ไม่ใช่พาเนลรวมด้านข้างแบบเลย์เอาต์
  // อื่น) ใช้ field ชุดนี้แยกต่างหากจาก rightPanelXXX โดยเฉพาะ เพื่อไม่ให้การปรับแต่งที่นี่กระทบ
  // เลย์เอาต์ตาราง/บอร์ดเรียกคิว ซึ่งยังใช้พาเนลรวม (.qd-right/rightPanelXXX) เดิมอยู่
  // ปิดกล่อง "เรียกแล้วไม่มา" เฉพาะบางช่อง (บางช่องไม่จำเป็นต้องใช้) — เก็บ id/name ของช่องที่ปิดไว้
  // แยกจาก showNoShowPanel ซึ่งเป็นสวิตช์รวมเปิด/ปิดทุกช่องพร้อมกัน
  vtNoShowHiddenSps: string[]
  vtNoShowHeights: Record<string, number> // ความสูง (px) ของกล่องไม่มาในแต่ละช่อง — key คือ sp.id
  vtNoShowDefaultHeight: number // ความสูง (px) เริ่มต้นของกล่องไม่มา ใช้เมื่อช่องนั้นยังไม่เคยลากปรับเอง
  vtNoShowLabel: string
  vtNoShowBg: string
  vtNoShowHeaderBg: string
  vtNoShowHeaderColor: string
  vtNoShowHeaderFontSize: number
  vtNoShowHeaderHeight: number
  vtNoShowQueueColor: string
  vtNoShowFontSize: number
  // กรอบ/พื้นหลังของคิวแต่ละใบในรายการไม่มา — ให้แยกคิวแต่ละใบออกจากกันเป็นสัดส่วน (เหมือนคิวที่กำลังเรียก)
  vtNoShowItemBg: string
  vtNoShowItemBorderColor: string
  vtNoShowItemBorderWidth: number
  vtNoShowMaxItems: number
  vtNoShowAutoScroll: boolean // เลื่อนอัตโนมัติเมื่อรายการเกิน vtNoShowMaxItems (แทนการตัดรายการเก่าทิ้ง)
  vtNoShowScrollSpeed: number
  // ความกว้าง (px) ของแต่ละคอลัมน์ช่องบริการ ปรับได้โดยลากเส้นแบ่งในหน้าจอ — key คือเลขคอลัมน์ (1-based)
  // เป็น string ไม่ตั้งค่า = แบ่งเท่ากันอัตโนมัติ (flex) คอลัมน์สุดท้ายเติมพื้นที่ที่เหลือเสมอ ไม่ใช้ค่านี้
  vtColWidths: Record<string, number>
  // ความสูง (px) ของกล่องแต่ละช่องบริการที่ซ้อนกันในคอลัมน์เดียวกัน ปรับได้โดยลากเส้นแบ่งแนวนอน —
  // key คือ id ของช่องบริการ (sp.id) ไม่ตั้งค่า = แบ่งเท่ากันอัตโนมัติ ช่องสุดท้ายในคอลัมน์เติมพื้นที่ที่เหลือเสมอ
  vtRowHeights: Record<string, number>
  vtShowWaiting: boolean // เปิด/ปิดรายการคิวที่รอเรียก
  vtWaitingLabel: string
  vtWaitingWidth: number // ความกว้าง (px) ของคอลัมน์คิวที่รอเรียก ปรับได้โดยลากเส้นแบ่ง
  vtWaitingBg: string
  vtWaitingHeaderBg: string
  vtWaitingHeaderColor: string
  vtWaitingHeaderFontSize: number // ขนาดตัวอักษรหัวข้อ "คิวที่รอเรียก" (เช่น "กำลังจัดยา")
  vtWaitingHeaderHeight: number // ความสูงหัวข้อ "คิวที่รอเรียก"
  vtWaitingQueueColor: string
  vtWaitingFontSize: number
  vtWaitingMaxItems: number
  vtWaitingAutoScroll: boolean
  vtWaitingScrollSpeed: number // seconds per ITEM (not per full loop) — keeps scroll speed constant no matter how long the list grows
  vtWaitingItemHeight: number
  // Header
  headerBg: string
  headerTextColor: string
  showClock: boolean
  clockColor: string
  soundEnabled: boolean
  // Table columns
  colSpHeader: string
  colQueueHeader: string
  tableHeaderBg: string
  tableHeaderColor: string
  spColumnBg: string
  spColumnColor: string
  spHeaderBg: string
  spHeaderColor: string
  showNoShowPanel: boolean
  noShowItemHeight: number
  queueBg: string
  queueBgAppt: string // สีพื้นช่องแสดงคิว ฝั่งคิวนัด (เมื่อ splitVisitType เปิด)
  queueBgWalkin: string // สีพื้นช่องแสดงคิว ฝั่งคิวไม่นัด (เมื่อ splitVisitType เปิด)
  queueColor: string
  spDisplayNames: Record<string, string>
  spFontSize: number
  spColumnWidth: number
  spColumnVisible: boolean
  borderColor: string
  borderWidth: number
  footerHeight: number
  // Right panel
  rightPanelBg: string
  rightPanelHeaderBg: string
  rightPanelHeaderColor: string
  rightPanelHeaderFontSize: number
  rightPanelLabel: string
  rightPanelQueueColor: string
  rightPanelWidth: number
  rightPanelFontSize: number
  rightPanelMaxItems: number
  rightPanelEmptyText: string
  rightPanelEmptyFontSize: number
  rightPanelEmptyColor: string
  // Auto-scroll only kicks in when the list actually overflows the visible panel height —
  // when everything already fits, the list just stays put even with this enabled.
  rightPanelAutoScroll: boolean
  rightPanelScrollSpeed: number
  // แผงคนไข้รอผล Lab/X-ray (ด้านขวา) — เมื่อเปิดพร้อมกับแผงเรียกแล้วไม่มา จะแบ่งพื้นที่ครึ่งหนึ่งของกันละกัน
  showLabXrayPanel: boolean
  labXrayPanelBg: string
  labXrayPanelLabel: string
  labXrayPanelHeaderBg: string
  labXrayPanelHeaderColor: string
  labXrayPanelHeaderFontSize: number
  labXrayPanelQueueColor: string
  labXrayPanelFontSize: number
  labXrayPanelMaxItems: number
  labXrayPanelEmptyText: string
  labXrayPanelEmptyFontSize: number
  labXrayPanelEmptyColor: string
  labXrayPanelAutoScroll: boolean
  labXrayPanelScrollSpeed: number // seconds per ITEM (not per full loop) — same scale-invariant semantics as vtWaitingScrollSpeed
  labXrayItemHeight: number
  // Font / animation
  font: string
  fontSize: number
  animationType: 'fade' | 'slide' | 'scale' | 'bounce'
  // Blink on call
  blinkEnabled: boolean
  blinkColor: string
  blinkTarget: 'bg' | 'text'
  blinkCount: number
  blinkSpeed: number
  // Footer
  showFooter: boolean
  marqueeText: string
  footerBg: string
  footerTextColor: string
  footerFontSize: number
  footerScrollSpeed: number
  // ข้อความกำหนดเองได้ แสดงลอยอยู่กึ่งกลางจอ (ทุกเลย์เอาต์) — ว่าง = ไม่แสดง
  customMessageText: string
  customMessageFontSize: number
  customMessageColor: string
  // สี/ขนาดตัวอักษร ของชื่อจอที่แสดงในแถบหัว (📺 ชื่อจอ) — แยกจากสีข้อความรวมของแถบหัว (headerTextColor)
  titleFontSize: number
  titleColor: string
  // Visibility & station config
  hiddenSPs: string[]
  displayStation: string
  filterDepts: string[]
  // Multi-column layout
  numColumns: number
  spColumns: Record<string, number>
  spRows: Record<string, number>
  // Per-column color override — key is column number (1-based) as string; falls back to
  // spColumnBg/spColumnColor/cbBg2 (or queueBg) when a column has no override set.
  columnColors: Record<string, { spBg: string; spColor: string; queueBg: string; queueBgAppt: string; queueBgWalkin: string }>
  // Per-column "ช่องบริการ" header text override — key is column number (1-based) as string;
  // falls back to colSpHeader when a column has no override set.
  columnHeaderText: Record<string, string>
  // Per-column "แสดงคิว" header text override — same key convention; falls back to colQueueHeader.
  columnQueueHeaderText: Record<string, string>
  // Display identity (set from URL ?id=)
  displayConfigId: string
  displayConfigName: string
  displayChannels: string[]
  // TTS (Text-to-Speech)
  ttsEnabled: boolean
  ttsSource: 'browser' | 'server'
  ttsPrefix1: string
  ttsMiddle: string
  ttsSuffix: string
  ttsVoiceName: string       // browser voice
  ttsServerVoiceName: string // Windows SAPI voice (server mode)
  ttsRate: number
  ttsPitch: number
  ttsVolume: number
  ttsShowName: boolean
  maskLastName: boolean
}

const DEFAULT: QDConfig = {
  title: 'ระบบคิวผู้ป่วยนอก',
  layout: 'table',
  splitVisitType: false,
  showUpcoming: false,
  upcomingCount: 5,
  cbFontSize1: 10,
  cbFontSize2: 4.5,
  cbBg1: '#ffffff',
  cbBg2: '#ffffff',
  cbBg2Appt: '',
  cbBg2Walkin: '',
  cbSpFontSize2: 1.6,
  showCbLeft: true,
  cbHeader1: 'คิวที่กำลังเรียก',
  cbLeftSize: 57,
  cbSpLabelFontSize: 1.4,
  cbHeaderFontSize: 20,
  cbHeaderHeight: 48,
  upcomingQueueMode: 'slot',
  vtCalledCount: 3,
  vtCalledBg: '#ffffff',
  vtCalledChipBg: '#ffffff',
  vtCalledGap: 10,
  vtCalledColor: '#1565c0',
  vtCalledFontSize: 12,
  vtCalledCenter: false,
  vtEmptyDashText: 'รอเรียกคิว',
  vtEmptyDashFontSize: 3.5,
  vtEmptyDashColor: '#dddddd',
  vtCalledBorderColor: '#bbbbbb',
  vtChannelBorderColor: '#2196f3',
  vtChannelBorderWidth: 0,
  vtHeaderFontSize: 14,
  vtHeaderHeight: 30,
  vtNoShowHiddenSps: [],
  vtNoShowHeights: {},
  vtNoShowDefaultHeight: 90,
  vtNoShowLabel: 'เรียกแล้วไม่มา',
  vtNoShowBg: '#2a0000',
  vtNoShowHeaderBg: '#7f0000',
  vtNoShowHeaderColor: '#ffffff',
  vtNoShowHeaderFontSize: 12,
  vtNoShowHeaderHeight: 26,
  vtNoShowQueueColor: '#ff6b6b',
  vtNoShowFontSize: 3,
  vtNoShowItemBg: '#ffffff',
  vtNoShowItemBorderColor: '#bbbbbb',
  vtNoShowItemBorderWidth: 2,
  vtNoShowMaxItems: 3,
  vtNoShowAutoScroll: false,
  vtNoShowScrollSpeed: 15,
  vtColWidths: {},
  vtRowHeights: {},
  vtShowWaiting: true,
  vtWaitingLabel: 'คิวที่รอเรียก',
  vtWaitingWidth: 300,
  vtWaitingBg: '#0d1b2a',
  vtWaitingHeaderBg: '#1565c0',
  vtWaitingHeaderColor: '#ffffff',
  vtWaitingHeaderFontSize: 16,
  vtWaitingHeaderHeight: 36,
  vtWaitingQueueColor: '#64b5f6',
  vtWaitingFontSize: 6,
  vtWaitingMaxItems: 10,
  vtWaitingAutoScroll: true,
  vtWaitingScrollSpeed: 3,
  vtWaitingItemHeight: 70,
  headerBg: '#1a237e',
  headerTextColor: '#ffffff',
  showClock: true,
  clockColor: '#ffd54f',
  soundEnabled: false,
  colSpHeader: 'ช่องบริการ',
  colQueueHeader: 'หมายเลขที่เรียกเข้าบริการ',
  tableHeaderBg: '#2e7d32',
  tableHeaderColor: '#ffffff',
  spColumnBg: '#f8f9fa',
  spColumnColor: '#1a1a2e',
  spHeaderBg: '#1a237e',
  spHeaderColor: '#ffffff',
  showNoShowPanel: true,
  noShowItemHeight: 80,
  queueBg: '#ffffff',
  queueBgAppt: '',
  queueBgWalkin: '',
  queueColor: '#1565c0',
  spDisplayNames: {},
  spFontSize: 6,
  spColumnWidth: 220,
  spColumnVisible: true,
  borderColor: '#bbbbbb',
  borderWidth: 2,
  footerHeight: 46,
  rightPanelBg: '#1a0000',
  rightPanelHeaderBg: '#7f0000',
  rightPanelHeaderColor: '#ffffff',
  rightPanelHeaderFontSize: 19,
  rightPanelLabel: 'เรียกแล้วไม่มา',
  rightPanelQueueColor: '#ff6b6b',
  rightPanelWidth: 260,
  rightPanelFontSize: 8,
  rightPanelMaxItems: 10,
  rightPanelEmptyText: 'ไม่มีรายการ',
  rightPanelEmptyFontSize: 16,
  rightPanelEmptyColor: '#555555',
  rightPanelAutoScroll: false,
  rightPanelScrollSpeed: 20,
  showLabXrayPanel: false,
  labXrayPanelBg: '#2a1a00',
  labXrayPanelLabel: 'รอผล Lab/X-ray',
  labXrayPanelHeaderBg: '#7a4a00',
  labXrayPanelHeaderColor: '#ffffff',
  labXrayPanelHeaderFontSize: 19,
  labXrayPanelQueueColor: '#ffb74d',
  labXrayPanelFontSize: 8,
  labXrayPanelMaxItems: 10,
  labXrayPanelEmptyText: 'ไม่มีรายการ',
  labXrayPanelEmptyFontSize: 16,
  labXrayPanelEmptyColor: '#555555',
  labXrayPanelAutoScroll: false,
  labXrayPanelScrollSpeed: 3,
  labXrayItemHeight: 80,
  font: 'Sarabun',
  fontSize: 8,
  animationType: 'scale',
  blinkEnabled: true,
  blinkColor: '#ffeb3b',
  blinkTarget: 'bg',
  blinkCount: 6,
  blinkSpeed: 300,
  showFooter: true,
  marqueeText: 'ยินดีต้อนรับสู่ระบบคิว | Welcome to Queue System | กรุณานั่งรอเรียกหมายเลขคิว',
  footerBg: '#1565c0',
  footerTextColor: '#ffffff',
  footerFontSize: 20,
  footerScrollSpeed: 30,
  customMessageText: '',
  customMessageFontSize: 4,
  customMessageColor: '#ffffff',
  titleFontSize: 22,
  titleColor: '#ffffff',
  hiddenSPs: [],
  displayStation: '',
  filterDepts: [],
  numColumns: 1,
  spColumns: {},
  spRows: {},
  columnColors: {},
  columnHeaderText: {},
  columnQueueHeaderText: {},
  displayConfigId: '',
  displayConfigName: '',
  displayChannels: [],
  ttsEnabled: false,
  ttsSource: 'browser',
  ttsPrefix1: 'ขอเชิญลำดับ',
  ttsMiddle: 'ที่โต๊ะซักประวัติหมายเลข',
  ttsSuffix: 'ค่ะ',
  ttsVoiceName: '',
  ttsServerVoiceName: '',
  ttsRate: 0.9,
  ttsPitch: 1.1,
  ttsVolume: 1.0,
  ttsShowName: false,
  maskLastName: false,
}

// Read display config ID from URL hash: /#/display?id=XXX
function getDisplayIdFromURL(): string {
  try {
    const hash = window.location.hash // e.g. "#/display?id=12345"
    const qIdx = hash.indexOf('?')
    if (qIdx === -1) return ''
    return new URLSearchParams(hash.slice(qIdx + 1)).get('id') || ''
  } catch { return '' }
}

const URL_DISPLAY_ID = getDisplayIdFromURL()
const STORAGE_KEY = URL_DISPLAY_ID ? `qd-config-${URL_DISPLAY_ID}` : 'qd-config'

function fixConfig(merged: Record<string, unknown>): QDConfig {
  // strip undefined so DEFAULT values are used for missing/undefined keys
  const clean = Object.fromEntries(Object.entries(merged).filter(([, v]) => v !== undefined && v !== null))
  const result = { ...DEFAULT, ...clean } as QDConfig
  if (result.fontSize > 20) result.fontSize = DEFAULT.fontSize
  if (!Array.isArray(result.hiddenSPs)) result.hiddenSPs = []
  if (!Array.isArray(result.vtNoShowHiddenSps)) result.vtNoShowHiddenSps = []
  if (typeof result.spDisplayNames !== 'object' || Array.isArray(result.spDisplayNames))
    result.spDisplayNames = {}
  if (typeof result.numColumns !== 'number' || result.numColumns < 1) result.numColumns = 1
  if (typeof result.spColumns !== 'object' || Array.isArray(result.spColumns)) result.spColumns = {}
  if (typeof result.spRows !== 'object' || Array.isArray(result.spRows)) result.spRows = {}
  if (typeof result.columnColors !== 'object' || Array.isArray(result.columnColors)) result.columnColors = {}
  if (typeof result.columnHeaderText !== 'object' || Array.isArray(result.columnHeaderText)) result.columnHeaderText = {}
  if (typeof result.columnQueueHeaderText !== 'object' || Array.isArray(result.columnQueueHeaderText)) result.columnQueueHeaderText = {}
  if (result.layout !== 'table' && result.layout !== 'callboard' && result.layout !== 'vertical') result.layout = 'table'
  if (typeof result.upcomingCount !== 'number' || result.upcomingCount < 1) result.upcomingCount = DEFAULT.upcomingCount
  if (typeof result.vtCalledCount !== 'number' || result.vtCalledCount < 1) result.vtCalledCount = DEFAULT.vtCalledCount
  if (typeof result.vtCalledFontSize !== 'number' || result.vtCalledFontSize <= 0) result.vtCalledFontSize = DEFAULT.vtCalledFontSize
  if (typeof result.vtEmptyDashText !== 'string' || !result.vtEmptyDashText) result.vtEmptyDashText = DEFAULT.vtEmptyDashText
  if (typeof result.vtEmptyDashFontSize !== 'number' || result.vtEmptyDashFontSize <= 0) result.vtEmptyDashFontSize = DEFAULT.vtEmptyDashFontSize
  if (typeof result.vtEmptyDashColor !== 'string' || !result.vtEmptyDashColor) result.vtEmptyDashColor = DEFAULT.vtEmptyDashColor
  if (typeof result.customMessageText !== 'string') result.customMessageText = DEFAULT.customMessageText
  if (typeof result.customMessageFontSize !== 'number' || result.customMessageFontSize <= 0) result.customMessageFontSize = DEFAULT.customMessageFontSize
  if (typeof result.customMessageColor !== 'string' || !result.customMessageColor) result.customMessageColor = DEFAULT.customMessageColor
  if (typeof result.titleFontSize !== 'number' || result.titleFontSize <= 0) result.titleFontSize = DEFAULT.titleFontSize
  if (typeof result.titleColor !== 'string' || !result.titleColor) result.titleColor = DEFAULT.titleColor
  if (typeof result.vtColWidths !== 'object' || Array.isArray(result.vtColWidths)) result.vtColWidths = {}
  if (typeof result.vtRowHeights !== 'object' || Array.isArray(result.vtRowHeights)) result.vtRowHeights = {}
  if (typeof result.vtWaitingWidth !== 'number' || result.vtWaitingWidth <= 0) result.vtWaitingWidth = DEFAULT.vtWaitingWidth
  if (typeof result.vtHeaderFontSize !== 'number' || result.vtHeaderFontSize <= 0) result.vtHeaderFontSize = DEFAULT.vtHeaderFontSize
  if (typeof result.vtHeaderHeight !== 'number' || result.vtHeaderHeight <= 0) result.vtHeaderHeight = DEFAULT.vtHeaderHeight
  if (typeof result.vtCalledChipBg !== 'string' || !result.vtCalledChipBg) result.vtCalledChipBg = DEFAULT.vtCalledChipBg
  if (typeof result.vtCalledGap !== 'number' || result.vtCalledGap < 0) result.vtCalledGap = DEFAULT.vtCalledGap
  if (typeof result.vtChannelBorderColor !== 'string' || !result.vtChannelBorderColor) result.vtChannelBorderColor = DEFAULT.vtChannelBorderColor
  if (typeof result.vtChannelBorderWidth !== 'number' || result.vtChannelBorderWidth < 0) result.vtChannelBorderWidth = DEFAULT.vtChannelBorderWidth
  if (typeof result.vtNoShowHeights !== 'object' || Array.isArray(result.vtNoShowHeights)) result.vtNoShowHeights = {}
  if (typeof result.vtNoShowDefaultHeight !== 'number' || result.vtNoShowDefaultHeight <= 0) result.vtNoShowDefaultHeight = DEFAULT.vtNoShowDefaultHeight
  if (typeof result.vtNoShowHeaderFontSize !== 'number' || result.vtNoShowHeaderFontSize <= 0) result.vtNoShowHeaderFontSize = DEFAULT.vtNoShowHeaderFontSize
  if (typeof result.vtNoShowItemBg !== 'string' || !result.vtNoShowItemBg) result.vtNoShowItemBg = DEFAULT.vtNoShowItemBg
  if (typeof result.vtNoShowItemBorderColor !== 'string' || !result.vtNoShowItemBorderColor) result.vtNoShowItemBorderColor = DEFAULT.vtNoShowItemBorderColor
  if (typeof result.vtNoShowItemBorderWidth !== 'number' || result.vtNoShowItemBorderWidth < 0) result.vtNoShowItemBorderWidth = DEFAULT.vtNoShowItemBorderWidth
  if (typeof result.vtWaitingHeaderFontSize !== 'number' || result.vtWaitingHeaderFontSize <= 0) result.vtWaitingHeaderFontSize = DEFAULT.vtWaitingHeaderFontSize
  if (typeof result.vtWaitingHeaderHeight !== 'number' || result.vtWaitingHeaderHeight <= 0) result.vtWaitingHeaderHeight = DEFAULT.vtWaitingHeaderHeight
  if (typeof result.vtNoShowHeaderHeight !== 'number' || result.vtNoShowHeaderHeight <= 0) result.vtNoShowHeaderHeight = DEFAULT.vtNoShowHeaderHeight
  if (typeof result.vtNoShowFontSize !== 'number' || result.vtNoShowFontSize <= 0) result.vtNoShowFontSize = DEFAULT.vtNoShowFontSize
  if (typeof result.vtNoShowMaxItems !== 'number' || result.vtNoShowMaxItems < 1) result.vtNoShowMaxItems = DEFAULT.vtNoShowMaxItems
  if (typeof result.vtNoShowScrollSpeed !== 'number' || result.vtNoShowScrollSpeed <= 0) result.vtNoShowScrollSpeed = DEFAULT.vtNoShowScrollSpeed
  if (typeof result.vtWaitingFontSize !== 'number' || result.vtWaitingFontSize <= 0) result.vtWaitingFontSize = DEFAULT.vtWaitingFontSize
  if (typeof result.vtWaitingMaxItems !== 'number' || result.vtWaitingMaxItems < 1) result.vtWaitingMaxItems = DEFAULT.vtWaitingMaxItems
  if (typeof result.labXrayPanelMaxItems !== 'number' || result.labXrayPanelMaxItems < 1) result.labXrayPanelMaxItems = DEFAULT.labXrayPanelMaxItems
  if (typeof result.vtWaitingItemHeight !== 'number' || result.vtWaitingItemHeight <= 0) result.vtWaitingItemHeight = DEFAULT.vtWaitingItemHeight
  if (typeof result.cbFontSize1 !== 'number' || result.cbFontSize1 <= 0) result.cbFontSize1 = DEFAULT.cbFontSize1
  if (typeof result.cbFontSize2 !== 'number' || result.cbFontSize2 <= 0) result.cbFontSize2 = DEFAULT.cbFontSize2
  if (typeof result.cbBg1 !== 'string' || !result.cbBg1) result.cbBg1 = DEFAULT.cbBg1
  if (typeof result.cbBg2 !== 'string' || !result.cbBg2) result.cbBg2 = DEFAULT.cbBg2
  if (typeof result.cbSpFontSize2 !== 'number' || result.cbSpFontSize2 <= 0) result.cbSpFontSize2 = DEFAULT.cbSpFontSize2
  if (typeof result.cbLeftSize !== 'number' || result.cbLeftSize < 20 || result.cbLeftSize > 80) result.cbLeftSize = DEFAULT.cbLeftSize
  if (typeof result.cbSpLabelFontSize !== 'number' || result.cbSpLabelFontSize <= 0) result.cbSpLabelFontSize = DEFAULT.cbSpLabelFontSize
  if (typeof result.cbHeaderFontSize !== 'number' || result.cbHeaderFontSize <= 0) result.cbHeaderFontSize = DEFAULT.cbHeaderFontSize
  if (typeof result.cbHeaderHeight !== 'number' || result.cbHeaderHeight <= 0) result.cbHeaderHeight = DEFAULT.cbHeaderHeight
  if (typeof result.cbHeader1 !== 'string') result.cbHeader1 = DEFAULT.cbHeader1
  if (!['slot', 'opd', 'cur_dep', 'slot_cur'].includes(result.upcomingQueueMode)) result.upcomingQueueMode = DEFAULT.upcomingQueueMode
  return result
}

function extractBadge(queueNo: string): string | null {
  const m = queueNo.match(/^([A-Za-ก-ฮ]+)/)
  return m ? m[1].toUpperCase() : null
}

// ปิด 4 ตัวท้ายนามสกุล → แสดงเป็น XXXX
function maskName(fullName: string): string {
  if (!fullName) return ''
  const spaceIdx = fullName.lastIndexOf(' ')
  if (spaceIdx === -1) return fullName // ไม่มีนามสกุล
  const firstName = fullName.slice(0, spaceIdx)
  const lastName = fullName.slice(spaceIdx + 1)
  // แทนที่ 4 ตัวท้าย (หรือทั้งหมดถ้าสั้นกว่า 4) ด้วย XXXX
  const visible = lastName.length > 4 ? lastName.slice(0, lastName.length - 4) : ''
  return `${firstName} ${visible}XXXX`
}

// สำหรับ TTS: ใช้ชื่อเต็ม (fname + lname) ตามที่ตั้งค่าในจอแสดงผล
// fullName = concat(fname, ' ', lname) เช่น "วิลาวัณย์ บุญลี"
function nameForTTS(fullName: string): string {
  return fullName || ''
}

// The global service-points fallback (server/index.js loadServicePoints default) names channels
// "ช่อง 1".."ช่อง 6", while a display's OWN dedicated channels (config.displayChannels) are bare
// "1".."9". A call placed without picking this display in QueueCall falls back to that global list,
// so servicePoint arrives as "ช่อง 1" — never matching this display's bare channel id, and duplicating
// the word "ช่อง"/ttsMiddle's own wording in both the on-screen badge and the TTS announcement.
// Stripping a leading "ช่อง" here (once, at the point every WS event is consumed) normalizes both.
// Only strip when a channel NUMBER follows ("ช่อง 1" → "1") — a named channel such as
// "ช่องรับยา 1" must stay intact, otherwise it becomes "รับยา 1" and never matches the display's
// own channel id "ช่องรับยา 1", so the called queue silently never appears on screen.
function normalizeSpId(sp: string): string {
  if (!sp) return sp
  return sp.replace(/^ช่อง\s*(?=\d)/, '').trim()
}

// splitVisitType: แบ่งคิวเป็นฝั่งนัด/walk-in — ไม่ระบุ visit_type (เช่น mode ที่ไม่มีข้อมูลนี้) ถือเป็น
// walk-in ไปก่อน เพราะ "นัด" คือกรณีพิเศษที่ต้องมีการจับคู่กับ oapp ชัดเจนเท่านั้น
function visitBucket(visitType?: string): 'appt' | 'walkin' {
  return visitType === 'appt' ? 'appt' : 'walkin'
}

// Callboard layout: shrink font size for longer queue codes so they don't overflow
// their (narrower, screen-shared) box — unlike the table layout's full-width cell.
function fitQueueFontSize(text: string, baseVw: number): number {
  const len = text.length || 1
  return len <= 3 ? baseVw : Math.max(baseVw * (3 / len), baseVw * 0.45)
}

// Callboard "upcoming" list (ส่วนที่ 4): scope to the selected room(s), falling back to the
// department of whatever was last called if none is explicitly selected — otherwise every
// department's oqueue sequence gets merged into one ranking and a department with naturally
// low numbers (e.g. pharmacy starting at 1) permanently outranks the room being worked right
// now. For opd/cur_dep modes, sort by ovst.oqueue (numeric) — matching the queue-call page —
// not by arrival time, and without grouping by department first (which is what pins a
// department-less queue to the top forever).
// ตัวตนของ "ห้องตรวจ" ที่ใช้กรอง — ต้องตรงกับ roomKeyOf ของหน้าเรียกคิว (QueueCall.tsx) เป๊ะๆ เพราะ
// ในโหมด 'slot' ฟิลด์ department คือแผนกต้นสังกัด (main_dep) ของคนไข้ ไม่ใช่ห้อง/หมอที่คิวอยู่จริง —
// ห้อง/หมอจริงคือ slot_doctor_name (มีก็ใช้ก่อน) มิฉะนั้นจะกรองผิดห้อง (ติดคิวแผนกอื่นที่ส่งต่อมา)
function roomKeyOf(mode: QDConfig['upcomingQueueMode'], q: QueueItem): string {
  return mode === 'slot' ? (q.slot_doctor_name || q.department || '') : (q.department || '')
}

function computeUpcomingQueues(cfg: QDConfig, data: QueueItem[], lastCalledDept: string | undefined): QueueItem[] {
  // เลย์เอาต์แนวตั้ง: เคารพ filterDepts ตรงๆ เท่านั้น (ว่าง = ทุกห้องตรวจ) ไม่ auto-scope ตามแผนกที่
  // เพิ่งเรียกล่าสุด — ต่างจากคอลัมน์/บอร์ดเรียกคิวซึ่งมักมีช่องเดียวจึงอิงแผนกล่าสุดได้ แต่จอแนวตั้ง
  // มีหลายช่องพร้อมกัน การ auto-scope ตามช่องที่เพิ่งเรียกจะทำให้รายการรอเรียกกระโดดไปมาไม่นิ่ง
  const scopeDepts = cfg.filterDepts.length > 0
    ? cfg.filterDepts
    : (cfg.layout === 'vertical' ? [] : (lastCalledDept ? [lastCalledDept] : []))
  const list = data
    .filter(q => q.status === 'waiting' || !q.status)
    // Once a room scope is active (explicit or auto from the last call), a queue with no
    // room identity at all doesn't belong to it — don't let it slip through as an exception.
    .filter(q => {
      if (scopeDepts.length === 0) return true
      const key = roomKeyOf(cfg.upcomingQueueMode, q)
      return !!key && scopeDepts.includes(key)
    })
  if (cfg.upcomingQueueMode === 'opd' || cfg.upcomingQueueMode === 'cur_dep') {
    list.sort((a, b) => {
      const na = Number(a.queue_no), nb = Number(b.queue_no)
      if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb
      return String(a.queue_no || '').localeCompare(String(b.queue_no || ''))
    })
  }
  return list
}

// คนไข้ที่สั่ง lab/x-ray ไว้แต่ผลยังไม่ออก ในขอบเขตห้องตรวจ (scopeDepts) ที่กำหนด — ใช้ roomKeyOf
// ตัวเดียวกับ computeUpcomingQueues เทียบ เพื่อให้ตรงกับ "ห้องตรวจที่เลือก" จริงบนหน้าเรียกคิวเสมอ
function computeLabXrayPending(
  data: QueueItem[],
  lxMap: Record<string, { lab_ordered?: boolean; confirm_report?: string | null; xray_ordered?: boolean; xray_confirm_radiology?: string | null }>,
  mode: QDConfig['upcomingQueueMode'],
  scopeDepts: string[]
): LabXrayPendingItem[] {
  const seenVn = new Set<string>()
  return data
    .filter((q: QueueItem) => {
      const lx = lxMap[q.vn]
      if (!lx) return false
      const labPending = lx.lab_ordered && lx.confirm_report !== 'Y'
      const xrayPending = lx.xray_ordered && lx.xray_confirm_radiology !== 'Y'
      if (!labPending && !xrayPending) return false
      if (scopeDepts.length > 0) {
        const key = roomKeyOf(mode, q)
        if (!key || !scopeDepts.includes(key)) return false
      }
      // คิวเดียวกัน (vn เดียวกัน) อาจมีหลายแถว/หลาย queue_slot (เช่น ตั้งค่า "อ่านคิว 2 รอบ") —
      // แสดงคนไข้คนนี้แค่ครั้งเดียวในแผงนี้ ไม่งั้นจะซ้ำ
      if (seenVn.has(q.vn)) return false
      seenVn.add(q.vn)
      return true
    })
    .map((q: QueueItem) => ({ vn: q.vn, queueNo: q.queue_slot || q.queue_no, servicePoint: q.service_point, queueName: q.queue_name, roomKey: roomKeyOf(mode, q) }))
}

export default function QueueDisplayPage() {
  const [config, setConfig] = useState<QDConfig>(() => {
    // localStorage — always use saved settings
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) return fixConfig(JSON.parse(saved))
    } catch {}
    return { ...DEFAULT }
  })
  const [saveDefaultMsg, setSaveDefaultMsg] = useState<string | null>(null)

  const [servicePoints, setServicePoints] = useState<ServicePoint[]>([])
  const [spQueues, setSpQueues] = useState<Record<string, string>>({})
  const [spNames, setSpNames] = useState<Record<string, string>>({})
  // ตาราง layout + splitVisitType: จำหมายเลข/ชื่อล่าสุดแยกฝั่งนัด (appt) และ walk-in ต่อช่องบริการ
  // อัพเดตคู่ขนานไปกับ spQueues/spNames ทุกจุดเสมอ ไม่ขึ้นกับว่า toggle เปิดอยู่หรือไม่ — เพื่อให้สลับ
  // toggle ไปมาได้โดยไม่เสียข้อมูลที่เรียกไปแล้ว
  const [spQueuesByVisit, setSpQueuesByVisit] = useState<Record<string, { appt?: string; walkin?: string }>>({})
  const [spNamesByVisit, setSpNamesByVisit] = useState<Record<string, { appt?: string; walkin?: string }>>({})
  const [rowAnimKeys, setRowAnimKeys] = useState<Record<string, number>>({})
  // Track call order — most recently called SP moves to top of display
  const [spCallOrder, setSpCallOrder] = useState<string[]>([])
  const [noShowQueues, setNoShowQueues] = useState<CallEntry[]>([])
  const [labXrayPending, setLabXrayPending] = useState<LabXrayPendingItem[]>([])
  // แคชผล lab/x-ray ล่าสุดไว้ใช้คำนวณ labXrayPending ซ้ำได้ทันทีตอน filterSync/เรียกคิวใหม่เข้ามา
  // โดยไม่ต้องยิง getLabXray() ซ้ำ (ผล lab ไม่ได้เปลี่ยนเร็วขนาดนั้น รอรอบ poll 15s อัพเดตพอ)
  const lxMapRef = useRef<Record<string, { lab_ordered?: boolean; confirm_report?: string | null; xray_ordered?: boolean; xray_confirm_radiology?: string | null }>>({})
  // Callboard layout: most recently called queue (across all channels) + upcoming/waiting preview
  const [lastCalled, setLastCalled] = useState<{ sp: string; queueNo: string; queueName: string; department?: string; animKey: number } | null>(null)
  const lastCalledRef = useRef(lastCalled)
  useEffect(() => { lastCalledRef.current = lastCalled }, [lastCalled])
  // เลย์เอาต์แนวตั้ง: โหมด+ห้องตรวจที่หน้าเรียกคิว (ของจอนี้) กำลังกรองอยู่จริง ใช้แทนค่า static
  // (upcomingQueueMode/filterDepts) ที่ตั้งไว้ในหน้าตั้งค่าจอ เมื่อมีหน้าเรียกคิวรายงานเข้ามา
  const [liveFilter, setLiveFilter] = useState<{ mode: string; filterDepts: string[] } | null>(null)
  const liveFilterRef = useRef(liveFilter)
  useEffect(() => { liveFilterRef.current = liveFilter }, [liveFilter])
  // โหลดค่า filter-sync ล่าสุดที่หน้าเรียกคิวเคยรายงานไว้ทันทีตอนจอนี้เพิ่งเปิด/รีเฟรช — เผื่อหน้าเรียกคิว
  // ตั้งค่าห้องตรวจไว้ตั้งแต่ก่อนจอนี้จะโหลดเสร็จ (จะไม่มีทาง broadcast มาถึงจออีกจนกว่าจะมีการเปลี่ยนค่า
  // ใหม่อีกครั้ง) ไม่งั้นแผง Lab/X-ray (และคิวที่รอเรียกของจอแนวตั้ง) จะไม่รู้ขอบเขตห้องตรวจจริงเลย
  useEffect(() => {
    if (!URL_DISPLAY_ID) return
    getDisplayFilterSync(URL_DISPLAY_ID).then(data => {
      if (data && data.mode) setLiveFilter({ mode: data.mode, filterDepts: data.filterDepts })
    })
  }, [])
  // Vertical layout: ประวัติคิวที่เรียกล่าสุด แยกเก็บ "ต่อช่องบริการ" (ใหม่สุดอยู่หน้า) — แต่ละช่อง
  // ค้างแสดงได้หลายคิวพร้อมกัน (vtCalledCount) เผื่อผู้ใช้ปรับจำนวนที่แสดงเพิ่มทีหลังจึงเก็บ buffer เกินไว้
  const [calledHistoryBySp, setCalledHistoryBySp] = useState<Record<string, Array<{ queueNo: string; queueName: string; animKey: number }>>>({})
  const pushCalledHistory = (sp: string, queueNo: string, queueName: string) => {
    setCalledHistoryBySp(prev => {
      const list = prev[sp] || []
      return { ...prev, [sp]: [{ queueNo, queueName, animKey: Date.now() }, ...list.filter(x => x.queueNo !== queueNo)].slice(0, 20) }
    })
  }
  const [waitingQueues, setWaitingQueues] = useState<QueueItem[]>([])
  const [clock, setClock] = useState(new Date())
  const [showSettings, setShowSettings] = useState(false)
  const [systemFonts, setSystemFonts] = useState<string[]>([])
  const [availDepts, setAvailDepts] = useState<string[]>([])

  const [blinkingSPs, setBlinkingSPs] = useState<Set<string>>(new Set())
  const blinkTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({})
  const servicePointsRef = useRef<ServicePoint[]>([])
  const [audioUnlocked, setAudioUnlocked] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const audioCtx = useRef<AudioContext | null>(null)
  // Display update buffered from queue:called — applied just before audio plays (sync display+audio).
  // Each entry owns its OWN fallback timer + played flag (not a single shared ref) — otherwise
  // calling a second queue (even to a different channel) before the first's audio arrives would
  // cancel the first call's 9s fallback via a shared ref, silently losing its announcement if the
  // server audio for it never arrives either.
  const pendingDisplayRef = useRef<Array<{sp:string; queueNo:string; queueName:string; displayConfigId?:string|null; department?:string; visitType?:string; played: boolean; fallbackTimer?: ReturnType<typeof setTimeout>}>>([])
  const audioQueue = useRef<Array<{ url: string; volume: number; display?: {sp:string; queueNo:string; queueName:string; department?:string; visitType?:string} }>>([])
  const audioPlaying = useRef(false)
  const audioGeneration = useRef(0)
  // Single reusable element — avoids Android WebView's ~12 HTMLAudioElement per-page hard limit
  const audioEl = useRef<HTMLAudioElement | null>(null)
  // Tracks successful plays — element is recycled every 15 plays to prevent Android WebView state accumulation
  const audioPlayCount = useRef(0)
  const isResizing = useRef(false)
  const configRef = useRef(config)
  // Snapshot of the last-saved config — restored if the settings panel is closed without saving
  // (e.g. toggling layout table↔callboard to preview, then closing with ✕ instead of บันทึก)
  const savedConfigSnapshot = useRef<QDConfig | null>(null)
  const [ttsVoices, setTtsVoices] = useState<SpeechSynthesisVoice[]>([])
  const [serverTtsVoices, setServerTtsVoices] = useState<string[]>([])
  const [loadingVoices, setLoadingVoices] = useState(false)
  const [previewState, setPreviewState] = useState<'idle' | 'loading' | 'ok' | 'err'>('idle')
  const [previewError, setPreviewError] = useState<string>('')
  const resizeStartX = useRef(0)
  const resizeStartW = useRef(0)

  // ลากหัวพาเนล "ตั้งค่าการแสดงผล" เพื่อขยับตำแหน่งซ้าย/ขวา (ค่าเริ่มต้น = กึ่งกลางจอเสมอ)
  const [panelOffset, setPanelOffset] = useState({ x: 0, y: 0 })
  const isDraggingPanel = useRef(false)
  const panelDragStart = useRef({ x: 0, y: 0, offX: 0, offY: 0 })

  // Password dialog for enabling ttsShowName
  const [showNamePwdDialog, setShowNamePwdDialog] = useState(false)
  const [namePwd, setNamePwd] = useState('')
  const [namePwdError, setNamePwdError] = useState(false)
  const namePwdRef = useRef<HTMLInputElement>(null)

  const handleToggleShowName = (v: boolean) => {
    if (v) {
      // เปิด → ต้องกรอกรหัสผ่านก่อน
      setNamePwd('')
      setNamePwdError(false)
      setShowNamePwdDialog(true)
      setTimeout(() => namePwdRef.current?.focus(), 80)
    } else {
      // ปิด → ไม่ต้องยืนยัน
      setConfig(c => ({ ...c, ttsShowName: false, maskLastName: false }))
    }
  }

  const confirmNamePwd = () => {
    if (namePwd === 'bms123456') {
      setConfig(c => ({ ...c, ttsShowName: true }))
      setShowNamePwdDialog(false)
      setNamePwd('')
    } else {
      setNamePwdError(true)
      namePwdRef.current?.select()
    }
  }

  // Keep configRef in sync for use inside effects without re-registering
  useEffect(() => { configRef.current = config }, [config])

  // Auto-save config to localStorage on every change
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(config)) } catch {}
  }, [config])

  // Load config from server on startup
  // - Display with ?id= → load from per-display config (isolated)
  // - Display without id → load from global qd-default-config
  useEffect(() => {
    const loader = URL_DISPLAY_ID
      ? getDisplayQDConfig(URL_DISPLAY_ID)
      : getQDDefaultConfig()

    loader.then(serverCfg => {
      if (!serverCfg) {
        if (!localStorage.getItem(STORAGE_KEY)) setConfig({ ...DEFAULT })
        return
      }
      if (!localStorage.getItem(STORAGE_KEY)) {
        setConfig(fixConfig(serverCfg))
      } else {
        // Sync all settings from server (per-display config is authoritative)
        setConfig(c => ({ ...fixConfig(serverCfg), displayConfigId: c.displayConfigId, displayConfigName: c.displayConfigName, displayChannels: c.displayChannels }))
      }
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // When settings panel opens: re-sync TTS config from server + reload server voices
  const TTS_KEYS_CONST: (keyof QDConfig)[] = [
    'ttsEnabled', 'ttsSource', 'ttsPrefix1', 'ttsMiddle', 'ttsSuffix',
    'ttsVoiceName', 'ttsServerVoiceName', 'ttsRate', 'ttsPitch', 'ttsVolume', 'soundEnabled', 'ttsShowName', 'maskLastName'
  ]
  useEffect(() => {
    if (!showSettings) return
    refreshServerVoices()
    const loader = URL_DISPLAY_ID ? getDisplayQDConfig(URL_DISPLAY_ID) : getQDDefaultConfig()
    loader.then(serverCfg => {
      if (!serverCfg) return
      setConfig(c => {
        const merged = { ...fixConfig(serverCfg), displayConfigId: c.displayConfigId, displayConfigName: c.displayConfigName, displayChannels: c.displayChannels }
        savedConfigSnapshot.current = merged
        return merged
      })
    })
  }, [showSettings]) // eslint-disable-line react-hooks/exhaustive-deps

  // Load TTS voices (Web Speech API)
  // Electron's voiceschanged event is unreliable — poll until voices are available
  useEffect(() => {
    const load = () => {
      const voices = window.speechSynthesis?.getVoices() ?? []
      if (voices.length > 0) setTtsVoices(voices)
    }
    load()
    window.speechSynthesis?.addEventListener('voiceschanged', load)
    const interval = setInterval(() => {
      const voices = window.speechSynthesis?.getVoices() ?? []
      if (voices.length > 0) {
        setTtsVoices(voices)
        clearInterval(interval)
      }
    }, 200)
    return () => {
      window.speechSynthesis?.removeEventListener('voiceschanged', load)
      clearInterval(interval)
    }
  }, [])

  // Load server TTS voices (Windows SAPI)
  const refreshServerVoices = () => {
    setLoadingVoices(true)
    getTTSVoices().then(v => { setServerTtsVoices(v); setLoadingVoices(false) }).catch(() => setLoadingVoices(false))
  }
  useEffect(() => { refreshServerVoices() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Load service points
  useEffect(() => {
    getServicePoints().then(sps => { setServicePoints(sps); servicePointsRef.current = sps })
  }, [])

  // Detect autoplay capability — browsers block audio until user interacts with the page.
  // No unlock-prompt overlay is shown (the display must never be blocked on refresh), so keep
  // silently retrying in the background in case the browser's autoplay policy allows it later
  // (e.g. media-engagement score builds up) or an incidental real tap/click unlocks it.
  useEffect(() => {
    let cancelled = false
    const tryUnlock = () => {
      if (cancelled) return
      const el = new Audio()
      el.muted = true
      el.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA='
      el.play().then(() => { el.pause(); if (!cancelled) setAudioUnlocked(true) }).catch(() => {})
    }
    tryUnlock()
    const onUserGesture = () => tryUnlock()
    window.addEventListener('pointerdown', onUserGesture)
    window.addEventListener('keydown', onUserGesture)
    const interval = setInterval(tryUnlock, 10000)
    return () => {
      cancelled = true
      window.removeEventListener('pointerdown', onUserGesture)
      window.removeEventListener('keydown', onUserGesture)
      clearInterval(interval)
    }
  }, [])

  // Track real fullscreen state (also changes if user exits via Esc/F11 outside our button)
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
    } else {
      document.documentElement.requestFullscreen().catch(() => {})
    }
  }

  // Clock tick
  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  // Poll no-show queues every 15s + load available depts
  useEffect(() => {
    const refresh = async () => {
      const cfg = configRef.current
      // Keep this display's channel list / name in sync with "จัดการหน้าจอแสดงคิว" — channels
      // added/removed there previously only took effect after a full page reload here.
      if (URL_DISPLAY_ID) {
        getDisplayConfigById(URL_DISPLAY_ID).then(dcfg => {
          if (!dcfg) return
          const channels = dcfg.channels || []
          setConfig(c => {
            const sameChannels = c.displayChannels.length === channels.length && c.displayChannels.every((ch, i) => ch === channels[i])
            if (sameChannels && c.displayConfigId === URL_DISPLAY_ID && c.displayConfigName === (dcfg.name || '')) return c
            return { ...c, displayConfigId: URL_DISPLAY_ID, displayConfigName: dcfg.name || '', displayChannels: channels }
          })
          if (dcfg.name) document.title = `จอ: ${dcfg.name} — Queue OPD`
        }).catch(() => {})
      }
      const [calls, queueRes, lxMap] = await Promise.all([
        getCallsToday(),
        getQueueList(cfg.upcomingQueueMode).catch(() => ({ success: false, data: [] })),
        getLabXray()
      ])
      setNoShowQueues(calls.filter((c: CallEntry) => c.status === 'skip' && !c.clearedFromDisplay))
      lxMapRef.current = lxMap
      // จอแนวตั้ง + มีหน้าเรียกคิวรายงานตัวกรองสดเข้ามา (ห้องตรวจ/โหมดที่กำลังกรองอยู่จริง) — ใช้ค่านั้น
      // แทน static upcomingQueueMode/filterDepts เฉพาะ "คิวที่รอเรียก" เท่านั้น ไม่กระทบ availDepts/
      // การจับคู่ชื่อคิวด้านล่างซึ่งยังอิงโหมดที่ตั้งไว้ในหน้าตั้งค่าจอตามเดิม
      const liveFilterNow = cfg.layout === 'vertical' ? liveFilterRef.current : null
      // แผง Lab/X-ray: ใช้ค่าห้องตรวจ/โหมดที่หน้าเรียกคิวกำลังกรองอยู่จริงเสมอ (ทุกเลย์เอาต์ ไม่ใช่แค่
      // จอแนวตั้งแบบ waitingQueues) เพราะผู้ใช้ต้องการให้แผงนี้ตรงกับ "ห้องตรวจที่เลือก" บนหน้าเรียกคิวจริง
      // เป็นหลักเสมอ — ถ้าไม่มีหน้าเรียกคิวรายงานเข้ามาเลย ค่อย fallback ไป filterDepts/แผนกที่เรียกล่าสุด
      const lxLiveFilter = liveFilterRef.current
      const lastCalledDept = lastCalledRef.current?.department
      const labXrayScopeMode = (lxLiveFilter ? lxLiveFilter.mode : cfg.upcomingQueueMode) as QDConfig['upcomingQueueMode']
      const labXrayScopeDepts = lxLiveFilter
        ? lxLiveFilter.filterDepts
        : (cfg.filterDepts.length > 0 ? cfg.filterDepts : (cfg.layout === 'vertical' ? [] : (lastCalledDept ? [lastCalledDept] : [])))
      if (queueRes.success) {
        const waitingAll = computeUpcomingQueues(cfg, queueRes.data, lastCalledRef.current?.department)
        if (!liveFilterNow) setWaitingQueues(waitingAll)
        // คนไข้ที่สั่ง lab/x-ray ไว้แต่ผลยังไม่ออก — ใช้ flag lab_ordered/xray_ordered ที่มี guard
        // "ไม่ได้สั่งเลยต้องไม่ติด" ถูกต้องแล้ว (ไม่ยืมพฤติกรรม labStatusOf เดิมของหน้าเรียกคิวที่ยังไม่มี guard นี้)
        // ถ้าหน้าเรียกคิวกำลังกรองอยู่ด้วยโหมดอื่นจาก cfg.upcomingQueueMode จะไปคำนวณใหม่ในบล็อก
        // lxLiveFilter ด้านล่างแทน (queueRes.data ชุดนี้ดึงมาด้วย cfg.upcomingQueueMode เท่านั้น)
        if (!lxLiveFilter) setLabXrayPending(computeLabXrayPending(queueRes.data, lxMap, cfg.upcomingQueueMode, labXrayScopeDepts))
        // Prewarm Edge TTS for upcoming queues × visible channels — eliminates delay on first call
        if (cfg.ttsEnabled && cfg.ttsSource === 'server') {
          const waiting = waitingAll
            .slice(0, 3)
            .map((q: QueueItem) => ({ no: q.queue_slot || String(q.queue_no), name: q.queue_name }))
          if (waiting.length > 0) {
            const spList = cfg.displayChannels?.length > 0
              ? cfg.displayChannels.slice(0, 5)
              : servicePointsRef.current.length > 0
                ? servicePointsRef.current.slice(0, 5).map(sp => sp.id)
                : ['1', '2', '3']
            prewarmTTS(waiting, spList, cfg.displayConfigId || '')
          }
        }
        const depts = Array.from(new Set(queueRes.data.map((q: QueueItem) => roomKeyOf(cfg.upcomingQueueMode, q)).filter(Boolean))).sort() as string[]
        setAvailDepts(depts)
        // อัพเดตชื่อโดยใช้ spQueues เป็น reference (match queueNo → name)
        // เพื่อป้องกันชื่อเก่า/ผิดช่องมาทับ
        setSpQueues(prev => {
          const nameMap: Record<string, string> = {}
          Object.entries(prev).forEach(([sp, qno]) => {
            if (!qno) return
            const match = queueRes.data.find((q: QueueItem) =>
              (q.queue_slot || q.queue_no) === qno && q.queue_name
            )
            if (match) nameMap[sp] = match.queue_name
          })
          if (Object.keys(nameMap).length > 0)
            setSpNames(names => ({ ...names, ...nameMap }))
          return prev
        })
      }
      if (liveFilterNow) {
        getQueueList(liveFilterNow.mode as QDConfig['upcomingQueueMode']).then(r2 => {
          if (!r2.success) return
          const liveCfg = { ...cfg, upcomingQueueMode: liveFilterNow.mode as QDConfig['upcomingQueueMode'], filterDepts: liveFilterNow.filterDepts }
          setWaitingQueues(computeUpcomingQueues(liveCfg, r2.data, lastCalledRef.current?.department))
        }).catch(() => {})
      }
      if (lxLiveFilter) {
        getQueueList(labXrayScopeMode).then(r3 => {
          if (!r3.success) return
          setLabXrayPending(computeLabXrayPending(r3.data, lxMapRef.current, labXrayScopeMode, labXrayScopeDepts))
        }).catch(() => {})
      }
    }
    refresh()
    const t = setInterval(refresh, 15000)
    return () => clearInterval(t)
  }, [])

  // อัพเดตทั้ง spQueues/spNames (รวม) และ spQueuesByVisit/spNamesByVisit (แยกนัด/walk-in) พร้อมกัน
  // ทุกจุดที่มีคิวใหม่เข้ามา — เก็บคู่ขนานเสมอไม่ว่า splitVisitType จะเปิดอยู่หรือไม่
  const applyQueueUpdate = (sp: string, queueNo: string, queueName: string, visitType?: string) => {
    setSpQueues(prev => ({ ...prev, [sp]: queueNo }))
    setSpNames(prev => ({ ...prev, [sp]: queueName }))
    const bucket = visitBucket(visitType)
    setSpQueuesByVisit(prev => ({ ...prev, [sp]: { ...prev[sp], [bucket]: queueNo } }))
    setSpNamesByVisit(prev => ({ ...prev, [sp]: { ...prev[sp], [bucket]: queueName } }))
  }

  // splitVisitType: blink เฉพาะฝั่งนัด/walk-in ที่เพิ่งถูกเรียกจริง (ไม่ใช่ทั้งคู่) — ใช้ key รวม sp+bucket
  // เมื่อเปิด toggle นี้ ไม่งั้นใช้ sp เฉยๆ เหมือนเดิม (merged mode / "ทดสอบกระพริบ" preview)
  const blinkKeyFor = (sp: string, visitType: string | undefined, splitVisitType: boolean) =>
    splitVisitType ? `${sp}::${visitBucket(visitType)}` : sp

  // key ของฝั่งตรงข้าม (สำหรับ clearKeys ของ triggerBlink) — เฉพาะตอน splitVisitType เปิดอยู่เท่านั้น
  const oppositeBlinkKey = (sp: string, visitType: string | undefined, splitVisitType: boolean): string[] => {
    if (!splitVisitType) return []
    const opposite = visitBucket(visitType) === 'appt' ? 'walkin' : 'appt'
    return [`${sp}::${opposite}`]
  }

  // เมื่อเรียกฝั่งหนึ่ง (เช่น walk-in) ต้องหยุดกระพริบฝั่งตรงข้าม (คิวนัด) ของช่องเดียวกันทันที ไม่ใช่แค่
  // "ไม่เริ่มกระพริบใหม่ให้ฝั่งนั้น" — ถ้าฝั่งตรงข้ามกำลังกระพริบค้างจากการเรียกครั้งก่อนอยู่พอดี (กรณีเรียก
  // ติดกันเร็วๆ ในห้องเดียวกัน ก่อนที่รอบกระพริบเดิมจะครบ) จะเห็นกระพริบคู่กันทั้งที่เรียกแค่ฝั่งเดียว
  const triggerBlink = (key: string, blinkCount: number, blinkSpeed: number, clearKeys: string[] = []) => {
    clearKeys.forEach(k => {
      clearTimeout(blinkTimers.current[k])
      delete blinkTimers.current[k]
    })
    clearTimeout(blinkTimers.current[key])
    setBlinkingSPs(prev => {
      const n = new Set(prev)
      clearKeys.forEach(k => n.delete(k))
      n.add(key)
      return n
    })
    blinkTimers.current[key] = setTimeout(() => {
      setBlinkingSPs(prev => { const n = new Set(prev); n.delete(key); return n })
    }, blinkCount * blinkSpeed * 2 + 400)
  }

  // WebSocket: real-time queue call events
  useEffect(() => {
    const off = onQueueCalled(data => {
      const cfg = configRef.current
      // Filter: if this display has an ID, only accept calls for this display (or untagged calls)
      if (cfg.displayConfigId && data.displayConfigId && data.displayConfigId !== cfg.displayConfigId) return

      // Filter: department — ถ้าตั้งค่ากรองแผนกไว้ และ event มีข้อมูลแผนก ต้องตรงกัน
      if (cfg.filterDepts.length > 0 && data.department && !cfg.filterDepts.includes(data.department)) return

      const isServerTts = cfg.ttsEnabled && cfg.ttsSource === 'server'
      const sp = normalizeSpId(data.servicePoint)

      if (isServerTts) {
        // Buffer display update — will be applied just before audio plays (keeps display+audio in sync).
        // Each call gets its own entry with its own fallback timer, so a second call (even to a
        // different channel) arriving before this one's audio does can never cancel THIS one's fallback.
        const entry: (typeof pendingDisplayRef)['current'][number] = {
          sp,
          queueNo: data.queueNo,
          queueName: (data as any).queueName || '',
          displayConfigId: data.displayConfigId,
          department: (data as any).department,
          visitType: data.visitType,
          played: false
        }
        pendingDisplayRef.current.push(entry)
        // Fallback: if queue:audio never arrives for THIS call (TTS failed), apply display + browser TTS after 9s
        const snapCfg = cfg
        entry.fallbackTimer = setTimeout(() => {
          if (entry.played) return
          entry.played = true
          const pi = pendingDisplayRef.current.indexOf(entry)
          if (pi >= 0) pendingDisplayRef.current.splice(pi, 1)
          applyQueueUpdate(entry.sp, entry.queueNo, entry.queueName, entry.visitType)
          setRowAnimKeys(prev => ({ ...prev, [entry.sp]: (prev[entry.sp] || 0) + 1 }))
          setLastCalled({ sp: entry.sp, queueNo: entry.queueNo, queueName: entry.queueName, department: entry.department, animKey: Date.now() })
          pushCalledHistory(entry.sp, entry.queueNo, entry.queueName)
          playTTS(entry.queueNo, entry.sp, snapCfg, entry.queueName)
        }, 9000)
      } else {
        // Non-server TTS or no TTS — update display immediately
        applyQueueUpdate(sp, data.queueNo, (data as any).queueName || '', data.visitType)
        setRowAnimKeys(prev => ({ ...prev, [sp]: (prev[sp] || 0) + 1 }))
        setLastCalled({ sp, queueNo: data.queueNo, queueName: (data as any).queueName || '', department: (data as any).department, animKey: Date.now() })
        pushCalledHistory(sp, data.queueNo, (data as any).queueName || '')
        if (cfg.blinkEnabled) {
          triggerBlink(blinkKeyFor(sp, data.visitType, cfg.splitVisitType), cfg.blinkCount, cfg.blinkSpeed, oppositeBlinkKey(sp, data.visitType, cfg.splitVisitType))
        }
        if (cfg.ttsEnabled && cfg.ttsSource !== 'server') {
          playTTS(data.queueNo, sp, cfg, (data as any).queueName)
        } else if (cfg.soundEnabled) {
          playBeep()
        }
      }
      setTimeout(() => {
        getCallsToday().then(c => setNoShowQueues(c.filter((x: CallEntry) => x.status === 'skip' && !x.clearedFromDisplay)))
        const liveFilterNow = cfg.layout === 'vertical' ? liveFilterRef.current : null
        const waitMode = liveFilterNow ? liveFilterNow.mode as QDConfig['upcomingQueueMode'] : cfg.upcomingQueueMode
        getQueueList(waitMode).then(r => {
          if (!r.success) return
          const waitCfg = liveFilterNow ? { ...cfg, upcomingQueueMode: waitMode, filterDepts: liveFilterNow.filterDepts } : cfg
          setWaitingQueues(computeUpcomingQueues(waitCfg, r.data, lastCalledRef.current?.department))
        }).catch(() => {})
        if (cfg.showLabXrayPanel) {
          const lxLiveFilter = liveFilterRef.current
          const lastCalledDept = lastCalledRef.current?.department
          const labXrayScopeMode = (lxLiveFilter ? lxLiveFilter.mode : cfg.upcomingQueueMode) as QDConfig['upcomingQueueMode']
          const labXrayScopeDepts = lxLiveFilter
            ? lxLiveFilter.filterDepts
            : (cfg.filterDepts.length > 0 ? cfg.filterDepts : (cfg.layout === 'vertical' ? [] : (lastCalledDept ? [lastCalledDept] : [])))
          getQueueList(labXrayScopeMode).then(r => {
            if (!r.success) return
            setLabXrayPending(computeLabXrayPending(r.data, lxMapRef.current, labXrayScopeMode, labXrayScopeDepts))
          }).catch(() => {})
        }
      }, 800)
    })
    return off
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // WebSocket: status changed (skip/done/waiting) — refresh no-show list immediately
  useEffect(() => {
    const off = onQueueStatusChanged(() => {
      getCallsToday().then(c => setNoShowQueues(c.filter((x: CallEntry) => x.status === 'skip' && !x.clearedFromDisplay)))
    })
    return off
  }, [])

  // Handle page visibility change — Android background/foreground & TV channel switch
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        // Invalidate all in-flight drain sessions + discard stale audio
        audioGeneration.current++
        audioQueue.current = []
        pendingDisplayRef.current.forEach(p => { p.played = true; if (p.fallbackTimer) clearTimeout(p.fallbackTimer) })
        pendingDisplayRef.current = []
        if (audioEl.current) {
          audioEl.current.onerror = null
          audioEl.current.onended = null
          audioEl.current.pause()
          audioEl.current.src = ''
        }
        audioPlaying.current = false
        if (audioCtx.current) {
          audioCtx.current.close().catch(() => {})
          audioCtx.current = null
        }
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  // Watchdog: if audioPlaying is stuck true for 15s+ with nothing actually playing, reset it
  // Covers the rare case where a Promise never resolves despite the 12s safety timeout
  useEffect(() => {
    const audioPlayingSince = { ts: 0 }
    const id = setInterval(() => {
      if (!audioPlaying.current) { audioPlayingSince.ts = 0; return }
      const el = audioEl.current
      const actuallyPlaying = el && !el.paused && !el.ended && el.readyState >= 2
      if (!actuallyPlaying) {
        if (audioPlayingSince.ts === 0) { audioPlayingSince.ts = Date.now(); return }
        if (Date.now() - audioPlayingSince.ts > 15000) {
          console.warn('[audio] watchdog: resetting stuck audioPlaying lock')
          audioPlaying.current = false
          audioPlayingSince.ts = 0
          if (audioQueue.current.length > 0) drainAudioQueue(audioGeneration.current)
        }
      } else {
        audioPlayingSince.ts = 0
      }
    }, 3000)
    return () => clearInterval(id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Play audio via HTMLAudioElement — single element reused to stay within Android WebView's ~12 per-page limit,
  // but recycled every 15 plays to prevent internal state accumulation on old WebViews
  const playAudioUrl = (url: string, volume: number): Promise<void> => {
    return new Promise((resolve) => {
      try {
        // Recycle element proactively to avoid Android WebView state rot
        audioPlayCount.current++
        if (!audioEl.current || audioPlayCount.current > 15) {
          if (audioEl.current) {
            // Clear handlers BEFORE src='' — prevents stale error events from
            // firing on the new element's done() closure after we create it
            audioEl.current.onerror = null
            audioEl.current.onended = null
            audioEl.current.pause()
            audioEl.current.src = ''
          }
          audioEl.current = new Audio()
          audioPlayCount.current = 1
        }
        const audio = audioEl.current
        audio.pause()
        audio.volume = Math.min(Math.max(volume, 0), 1)
        audio.src = url.includes('?') ? `${url}&_t=${Date.now()}` : `${url}?_t=${Date.now()}`
        audio.load() // Explicit reset+reload — fixes stale internal state on old Android WebViews

        let settled = false
        // failed=true → force recycle on next call, but NEVER nullify audioEl.current:
        // a stale safety timer from a previous play session fires 8s later and would null out
        // the CURRENT session's element, causing two audio elements to play simultaneously.
        const done = (failed = false) => {
          if (!settled) {
            settled = true
            if (failed) audioPlayCount.current = 16 // trigger recycle next call
            resolve()
          }
        }
        const safety = setTimeout(() => done(true), 8000)
        audio.onended = () => { clearTimeout(safety); done() }
        audio.onerror = () => { clearTimeout(safety); done(true) }
        try {
          const p = audio.play()
          if (p !== undefined) {
            p.catch(() => { clearTimeout(safety); done(true) })
          } else {
            // Old Android: play() returns undefined — detect silent failure after 3s
            // (if audio started, paused=false; if failed silently, paused=true)
            setTimeout(() => { if (!settled && audio.paused) { clearTimeout(safety); done(true) } }, 3000)
          }
        } catch { clearTimeout(safety); done(true) }
      } catch { resolve() }
    })
  }

  // Drain audio queue sequentially — generation prevents stale async sessions from
  // resetting audioPlaying after a newer session has taken over
  const drainAudioQueue = async (gen: number) => {
    if (audioPlaying.current) return
    audioPlaying.current = true
    while (audioQueue.current.length > 0 && gen === audioGeneration.current) {
      const item = audioQueue.current.shift()!
      // Apply display update BEFORE playing audio — ensures display shows new queue as announcement starts
      if (item.display) {
        const { sp, queueNo, queueName, department, visitType } = item.display
        applyQueueUpdate(sp, queueNo, queueName, visitType)
        setRowAnimKeys(prev => ({ ...prev, [sp]: (prev[sp] || 0) + 1 }))
        setLastCalled({ sp, queueNo, queueName, department, animKey: Date.now() })
        pushCalledHistory(sp, queueNo, queueName)
        if (configRef.current.blinkEnabled) {
          const key = blinkKeyFor(sp, visitType, configRef.current.splitVisitType)
          const oppositeKeys = oppositeBlinkKey(sp, visitType, configRef.current.splitVisitType)
          clearTimeout(blinkTimers.current[key])
          oppositeKeys.forEach(k => { clearTimeout(blinkTimers.current[k]); delete blinkTimers.current[k] })
          // Force the CSS blink animation to restart from frame 0 even if this key is already
          // blinking (e.g. "อ่านคิว 2 รอบ", or a second call landing before the first blink
          // finished) — re-adding to a Set that already has key is a no-op React can see right
          // through, so the animation just keeps running instead of restarting. Dropping it first
          // and re-adding on the next frame removes the animation style and reapplies it, which
          // is what actually makes the browser restart it. Also drop the opposite bucket's key here
          // (not just skip re-adding it) so a call to one side always stops a still-blinking sibling
          // from a previous call, instead of letting both blink together until the sibling's own timer expires.
          setBlinkingSPs(prev => {
            const n = new Set(prev)
            n.delete(key)
            oppositeKeys.forEach(k => n.delete(k))
            return n
          })
          requestAnimationFrame(() => {
            setBlinkingSPs(prev => new Set([...prev, key]))
          })
          blinkTimers.current[key] = setTimeout(() => {
            setBlinkingSPs(prev => { const n = new Set(prev); n.delete(key); return n })
          }, configRef.current.blinkCount * configRef.current.blinkSpeed * 2 + 400)
        }
      }
      try {
        await playAudioUrl(item.url, item.volume)
      } catch { /* playAudioUrl should never reject — belt-and-suspenders guard */ }
      if (audioQueue.current.length > 0 && gen === audioGeneration.current) {
        await new Promise(r => setTimeout(r, 400))
      }
    }
    // Only release lock if we are still the current session
    if (gen === audioGeneration.current) {
      audioPlaying.current = false
      if (audioQueue.current.length > 0) drainAudioQueue(audioGeneration.current)
    }
  }

  const enqueueAudio = (url: string, volume: number, display?: {sp:string; queueNo:string; queueName:string; department?:string; visitType?:string}) => {
    audioQueue.current.push({ url, volume, display })
    drainAudioQueue(audioGeneration.current)
  }

  // WebSocket: async TTS audio ready — queue in order, never interrupt current announcement
  useEffect(() => {
    const off = onQueueAudio(data => {
      const cfg = configRef.current
      if (cfg.displayConfigId && data.displayConfigId && data.displayConfigId !== cfg.displayConfigId) return
      if (cfg.filterDepts.length > 0 && (data as any).department && !cfg.filterDepts.includes((data as any).department)) return
      if (window.speechSynthesis?.speaking) window.speechSynthesis.cancel()
      // Match this audio to ITS OWN pending entry by servicePoint+queueNo — not a blind FIFO shift().
      // Two calls can arrive close together (e.g. different channels) and their server TTS can finish
      // out of order, so shift() would sometimes pop the wrong entry and pair the wrong display update
      // with this audio (or leave the true match permanently stuck, silencing a later call).
      const audioSp = normalizeSpId(data.servicePoint || '')
      const pi = pendingDisplayRef.current.findIndex(p => !p.played && p.sp === audioSp && p.queueNo === data.queueNo)
      let pending: (typeof pendingDisplayRef)['current'][number] | undefined
      if (pi >= 0) {
        pending = pendingDisplayRef.current.splice(pi, 1)[0]
        pending.played = true
        if (pending.fallbackTimer) clearTimeout(pending.fallbackTimer)
      } else {
        // No servicePoint/queueNo on this broadcast (older server) or already consumed — fall back to FIFO
        pending = pendingDisplayRef.current.shift()
        if (pending) { pending.played = true; if (pending.fallbackTimer) clearTimeout(pending.fallbackTimer) }
      }
      // Enqueue audio + display update — drain applies display then plays audio in order
      const displayUpdate = pending ? { sp: pending.sp, queueNo: pending.queueNo, queueName: pending.queueName, department: pending.department, visitType: pending.visitType } : undefined
      enqueueAudio(data.audioUrl, cfg.ttsVolume ?? 1, displayUpdate)
      // "อ่านคิว 2 รอบ" — queue the same clip again right after, replaying the same blink/row
      // animation too so the second read looks and sounds identical to the first
      if (data.repeat) enqueueAudio(data.audioUrl, cfg.ttsVolume ?? 1, displayUpdate)
    })
    return off
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Display config broadcast — only global default displays (no ?id=) should react to this;
  // per-display screens have their own isolated config (loaded/saved via qd-config/:id) and must
  // not be overwritten by another screen's global-default save.
  useEffect(() => {
    const off = onDisplayConfig(cfg => {
      if (configRef.current.displayConfigId) return
      setConfig(c => ({ ...c, ...(cfg as Partial<QDConfig>) }))
    })
    return off
  }, [])

  // queue:clear — reset spQueues สำหรับจอนี้
  useEffect(() => {
    const off = onQueueClear(data => {
      const cfg = configRef.current
      // ถ้า event ระบุ displayConfigId ต้องตรงกับจอนี้จึงเคลีย
      if (data.displayConfigId && cfg.displayConfigId && data.displayConfigId !== cfg.displayConfigId) return
      // ระบุช่องมาด้วย — เคลียเฉพาะช่องนั้น ไม่กระทบช่องอื่นของจอเดียวกัน
      if (data.channel) {
        const ch = normalizeSpId(data.channel)
        const dropKey = <T,>(obj: Record<string, T>): Record<string, T> => {
          const { [ch]: _drop, ...rest } = obj
          return rest
        }
        setSpQueues(dropKey)
        setSpNames(dropKey)
        setSpQueuesByVisit(dropKey)
        setSpNamesByVisit(dropKey)
        setCalledHistoryBySp(dropKey)
        setLastCalled(prev => (prev && normalizeSpId(prev.sp) === ch ? null : prev))
        setNoShowQueues(prev => prev.filter(x => normalizeSpId(x.servicePoint) !== ch))
        return
      }
      setSpQueues({})
      setSpNames({})
      setSpQueuesByVisit({})
      setSpNamesByVisit({})
      setLastCalled(null)
      setCalledHistoryBySp({})
      // Server already deleted the matching no-show entries (so a later poll stays clear too);
      // clear it here as well for instant feedback instead of waiting for the next poll.
      setNoShowQueues([])
    })
    return off
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // queue:filterSync — หน้าเรียกคิว (ของจอนี้) รายงานโหมด+ห้องตรวจที่กำลังกรองอยู่จริง ใช้แทน
  // static upcomingQueueMode/filterDepts เฉพาะ "คิวที่รอเรียก" ของเลย์เอาต์แนวตั้งเท่านั้น
  useEffect(() => {
    const off = onQueueFilterSync(data => {
      const cfg = configRef.current
      if (!data.displayConfigId || !cfg.displayConfigId || data.displayConfigId !== cfg.displayConfigId) return
      if (!data.mode) return
      setLiveFilter({ mode: data.mode, filterDepts: data.filterDepts })
      // แผง Lab/X-ray: ทุกเลย์เอาต์ที่เปิดแผงนี้ไว้ ต้องตามห้องตรวจที่หน้าเรียกคิวกำลังเลือกอยู่จริงทันที
      if (cfg.showLabXrayPanel) {
        getQueueList(data.mode as QDConfig['upcomingQueueMode']).then(r => {
          if (!r.success) return
          setLabXrayPending(computeLabXrayPending(r.data, lxMapRef.current, data.mode as QDConfig['upcomingQueueMode'], data.filterDepts))
        }).catch(() => {})
      }
      if (cfg.layout !== 'vertical') return
      getQueueList(data.mode as QDConfig['upcomingQueueMode']).then(r => {
        if (!r.success) return
        const liveCfg = { ...cfg, upcomingQueueMode: data.mode as QDConfig['upcomingQueueMode'], filterDepts: data.filterDepts }
        setWaitingQueues(computeUpcomingQueues(liveCfg, r.data, lastCalledRef.current?.department))
      }).catch(() => {})
    })
    return off
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const playBeep = () => {
    try {
      if (!audioCtx.current) audioCtx.current = new AudioContext()
      const ctx = audioCtx.current
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.frequency.setValueAtTime(880, ctx.currentTime)
      osc.frequency.setValueAtTime(1100, ctx.currentTime + 0.1)
      gain.gain.setValueAtTime(0.3, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4)
      osc.start(ctx.currentTime)
      osc.stop(ctx.currentTime + 0.4)
    } catch {}
  }

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault()
    isResizing.current = true
    resizeStartX.current = e.clientX
    resizeStartW.current = config.spColumnWidth

    const onMove = (ev: MouseEvent) => {
      if (!isResizing.current) return
      const delta = ev.clientX - resizeStartX.current
      const w = Math.max(60, Math.min(500, resizeStartW.current + delta))
      setConfig(c => ({ ...c, spColumnWidth: Math.round(w) }))
    }
    const onUp = () => {
      isResizing.current = false
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

  // Generic drag-to-resize for the vertical layout's column/panel widths — reads the dragged
  // handle's previous sibling's current rendered width as the starting point (no need to track a
  // "default" per key), then reports the new px width to `apply` on every mousemove.
  const startVtDrag = (apply: (width: number) => void, min = 100, max = 1600) => (e: React.MouseEvent) => {
    e.preventDefault()
    const handle = e.currentTarget as HTMLElement
    const regionEl = handle.previousElementSibling as HTMLElement | null
    const startWidth = regionEl ? regionEl.getBoundingClientRect().width : 200
    const startX = e.clientX
    const onMove = (ev: MouseEvent) => {
      apply(Math.round(Math.max(min, Math.min(max, startWidth + (ev.clientX - startX)))))
    }
    const onUp = () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

  // Same idea as startVtDrag but for a horizontal divider that resizes HEIGHT (stacked channel
  // boxes within one vertical-layout column) instead of width. Pass `startOverride` when the
  // handle isn't placed directly after the region it resizes (e.g. the no-show box's handle
  // sits ABOVE it for visual placement) — otherwise previousElementSibling would measure the
  // wrong element and the drag would resize something else entirely.
  const startVtDragV = (apply: (height: number) => void, startOverride?: number, min = 60, max = 1200) => (e: React.MouseEvent) => {
    e.preventDefault()
    const handle = e.currentTarget as HTMLElement
    const regionEl = handle.previousElementSibling as HTMLElement | null
    const startHeight = startOverride ?? (regionEl ? regionEl.getBoundingClientRect().height : 150)
    const startY = e.clientY
    const onMove = (ev: MouseEvent) => {
      apply(Math.round(Math.max(min, Math.min(max, startHeight + (ev.clientY - startY)))))
    }
    const onUp = () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

  const startPanelDrag = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.qd-panel-close')) return
    e.preventDefault()
    isDraggingPanel.current = true
    panelDragStart.current = { x: e.clientX, y: e.clientY, offX: panelOffset.x, offY: panelOffset.y }

    const onMove = (ev: MouseEvent) => {
      if (!isDraggingPanel.current) return
      const { x, y, offX, offY } = panelDragStart.current
      setPanelOffset({ x: offX + (ev.clientX - x), y: offY + (ev.clientY - y) })
    }
    const onUp = () => {
      isDraggingPanel.current = false
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

  const playTTS = (queueNo: string, servicePoint: string, cfg: QDConfig, queueName?: string) => {
    if (!window.speechSynthesis) return
    // เมื่อเปิดประกาศชื่อ: อ่านแค่นามสกุล (lname) แทนเลขคิว
    const ttsName = queueName ? nameForTTS(queueName) : ''
    const text = cfg.ttsShowName && ttsName
      ? [cfg.ttsPrefix1, ttsName, cfg.ttsMiddle, servicePoint, cfg.ttsSuffix].filter(Boolean).join(' ')
      : [cfg.ttsPrefix1, queueNo, cfg.ttsMiddle, servicePoint, cfg.ttsSuffix].filter(Boolean).join(' ')
    window.speechSynthesis.cancel()
    const utt = new SpeechSynthesisUtterance(text)
    utt.lang = 'th-TH'
    utt.rate = cfg.ttsRate
    utt.pitch = cfg.ttsPitch
    utt.volume = cfg.ttsVolume
    const voices = window.speechSynthesis.getVoices()
    const picked = voices.find(v => v.name === cfg.ttsVoiceName)
      || voices.find(v => v.lang === 'th-TH')
      || voices.find(v => v.lang.startsWith('th'))
    // If this display uses server TTS and no Thai voice is available, stay silent.
    // Playing English default is worse than silence when the configured voice is Thai.
    if (!picked && cfg.ttsSource === 'server') return
    if (picked) utt.voice = picked
    window.speechSynthesis.speak(utt)
  }

  const previewTTS = async () => {
    if (config.ttsSource === 'server') {
      setPreviewState('loading')
      setPreviewError('')
      try {
        const text = [config.ttsPrefix1, 'A001', config.ttsMiddle, '1', config.ttsSuffix].filter(Boolean).join(' ')
        const result = await previewServerTTS(text, config.ttsServerVoiceName, config.ttsRate ?? 1)
        if (result.url) {
          await playAudioUrl(result.url, config.ttsVolume ?? 1)
          setPreviewState('ok')
        } else {
          setPreviewError(result.error || 'error')
          setPreviewState('err')
        }
      } catch (e: unknown) {
        setPreviewError(e instanceof Error ? e.message : 'error')
        setPreviewState('err')
      }
      setTimeout(() => setPreviewState('idle'), 8000)
    } else {
      playTTS('A001', '1', config)
    }
  }

  const openSettings = () => {
    setShowSettings(true)
    setPanelOffset({ x: 0, y: 0 })
    getSystemFonts().then(setSystemFonts)
  }

  // แก้ชื่อจอ — ต้องอัปเดตที่ "จัดการหน้าจอแสดงคิว" (DisplayConfigItem.name) ด้วย ไม่ใช่แค่ local config
  // เพราะมี effect โพลทุก 15s ที่ดึงชื่อจากตรงนั้นมาทับ config.displayConfigName (บรรทัด ~733) อยู่แล้ว
  const renameDisplay = async (newName: string) => {
    if (!URL_DISPLAY_ID) return
    setConfig(c => ({ ...c, displayConfigName: newName }))
    const dcfg = await getDisplayConfigById(URL_DISPLAY_ID)
    if (!dcfg) return
    await updateDisplayConfigItem(URL_DISPLAY_ID, { ...dcfg, name: newName })
  }

  const saveConfig = async () => {
    if (URL_DISPLAY_ID) {
      await saveDisplayQDConfig(URL_DISPLAY_ID, config)
    } else {
      await saveQDDefaultConfig(config)
      updateDisplayConfig(config as unknown as DisplayConfig)
    }
    savedConfigSnapshot.current = config
    setShowSettings(false)
  }

  const saveAsDefault = async () => {
    if (URL_DISPLAY_ID) {
      await saveDisplayQDConfig(URL_DISPLAY_ID, config)
      setSaveDefaultMsg('บันทึกการตั้งค่าจอนี้สำเร็จ ✓')
    } else {
      await saveQDDefaultConfig(config)
      setSaveDefaultMsg('บันทึกเป็นค่าเริ่มต้นสำเร็จ ✓')
    }
    savedConfigSnapshot.current = config
    setTimeout(() => setSaveDefaultMsg(null), 2500)
  }

  // ปิดตั้งค่าโดยไม่บันทึก — คืนค่ากลับไปเป็นค่าที่บันทึกไว้ล่าสุด (กันกรณีลองสลับ
  // เลย์เอาต์ตาราง/บอร์ดเรียกคิวไปมาเพื่อดูตัวอย่าง แล้วปิดโดยไม่ได้กดบันทึก)
  const closeSettingsWithoutSaving = () => {
    if (savedConfigSnapshot.current) {
      const snap = savedConfigSnapshot.current
      setConfig(c => ({ ...snap, displayConfigId: c.displayConfigId, displayConfigName: c.displayConfigName, displayChannels: c.displayChannels }))
    }
    setShowSettings(false)
  }

  // Derived: use display-specific channels if this display has an ID, otherwise global SPs —
  // either way, apply hiddenSPs (เปิด/ปิด toggle) so a turned-off channel never renders
  const baseSPs = config.displayConfigId && config.displayChannels.length > 0
    ? config.displayChannels.map(ch => ({ id: ch, name: ch }))
    : servicePoints
  const visibleSPs = baseSPs.filter(sp => !config.hiddenSPs.includes(sp.id) && !config.hiddenSPs.includes(sp.name))

  const toggleFilterDept = (dept: string) =>
    setConfig(c => ({
      ...c,
      filterDepts: c.filterDepts.includes(dept)
        ? c.filterDepts.filter(d => d !== dept)
        : [...c.filterDepts, dept]
    }))

  const toggleSPVisibility = (sp: ServicePoint) => {
    const hidden = config.hiddenSPs.includes(sp.id) || config.hiddenSPs.includes(sp.name)
    setConfig(c => ({
      ...c,
      hiddenSPs: hidden
        ? c.hiddenSPs.filter(x => x !== sp.id && x !== sp.name)
        : [...c.hiddenSPs, sp.id]
    }))
  }

  const setSpDisplayName = (sp: ServicePoint, name: string) => {
    setConfig(c => ({
      ...c,
      spDisplayNames: { ...c.spDisplayNames, [sp.id]: name }
    }))
  }

  // เรียกแล้วไม่มา — ขอบเขตตามช่องบริการที่จอนี้แสดงจริง (visibleSPs/displayChannels) ไม่ใช่
  // "แผนกของคิวล่าสุดที่เรียก" แบบเดิม — ค่าหลังนี้มาจาก broadcast ที่ทุกจอได้รับเหมือนกัน จอไหน
  // เรียกล่าสุดก็ทำให้ทุกจอ (รวมถึงจอห้องอื่น) เปลี่ยนขอบเขตตาม ทำให้คิวไม่มาของทุกห้องปนกันหมด
  // ช่องบริการของแต่ละจอกลับคงที่ตามที่ตั้งค่าไว้จริง จึงใช้แยกคิวไม่มาต่อจอได้แม่นยำกว่า
  // ยังคง config.filterDepts ไว้เป็นตัวกรองแผนกเพิ่มเติม (ถ้ามีการตั้งค่า) ควบคู่กับช่องบริการ
  const noShowScopeChannels = visibleSPs.map(sp => normalizeSpId(sp.id))
  const filteredNoShow = noShowQueues.filter(q => {
    const inChannel = noShowScopeChannels.length === 0 || noShowScopeChannels.includes(normalizeSpId(q.servicePoint))
    const inDept = config.filterDepts.length === 0 || (!!q.department && config.filterDepts.includes(q.department))
    return inChannel && inDept
  })
  // labXrayPending ถูกกรองตามขอบเขตห้องตรวจ (filterDepts หรือ auto-scope ตามแผนกที่เพิ่งเรียกล่าสุด)
  // ไว้ตั้งแต่ตอนคำนวณใน poll effect แล้ว (เหมือน computeUpcomingQueues) — ใช้ได้ตรงๆ ไม่ต้องกรองซ้ำ
  const filteredLabXrayPending = labXrayPending

  const fontFace = `'${config.font}', 'Sarabun', 'Tahoma', sans-serif`
  const animClass = { fade: 'anim-fade', slide: 'anim-slide', scale: 'anim-scale', bounce: 'anim-bounce' }[config.animationType]
  const marqueeStyle = { animationDuration: `${config.footerScrollSpeed}s`, fontSize: config.footerFontSize }
  const border = `${config.borderWidth}px solid ${config.borderColor}`

  const renderColumn = (sps: typeof visibleSPs, colIdx: number) => {
    // สีแยกตามคอลัมน์มีผลเฉพาะตอนตั้งหลายคอลัมน์ (ช่องตั้งค่าก็ซ่อนตอน numColumns=1) — ถ้าลดกลับมา
    // เหลือ 1 คอลัมน์ ไม่ควรให้ค่าที่เคยตั้งไว้ตอนทดลองหลายคอลัมน์มาทับสีส่วนกลางแบบมองไม่เห็นที่มา
    const colColor = config.numColumns > 1 ? config.columnColors[String(colIdx + 1)] : undefined
    const colHeaderText = config.columnHeaderText[String(colIdx + 1)] || config.colSpHeader
    const colQueueHeaderText = config.columnQueueHeaderText[String(colIdx + 1)] || config.colQueueHeader
    return (
    <div key={colIdx} className="qd-main" style={{ position: 'relative', borderRight: border }}>
      {config.spColumnVisible && colIdx === 0 && (
        <div className="qd-col-resizer" style={{ left: config.spColumnWidth }} onMouseDown={startResize} title="ลากเพื่อปรับความกว้าง" />
      )}
      <div className="qd-thead">
        {config.spColumnVisible && (
          <div className="qd-th qd-th-sp" style={{ width: config.spColumnWidth, minWidth: config.spColumnWidth, background: config.spHeaderBg, color: config.spHeaderColor, borderRight: border, borderBottom: border }}>
            <span className="qd-th-label">{colHeaderText}</span>
          </div>
        )}
        <div className="qd-th qd-th-queue" style={{ background: config.tableHeaderBg, color: config.tableHeaderColor, borderBottom: border }}>
          {config.splitVisitType ? (
            <div className="qd-th-queue-split">
              <span className="qd-th-queue-split-half">คิวนัด</span>
              <span className="qd-th-queue-split-half">คิวไม่นัด</span>
            </div>
          ) : colQueueHeaderText}
        </div>
      </div>
      <div className="qd-tbody">
        {sps.length === 0 ? (
          <div className="qd-empty">{servicePoints.length === 0 ? 'กำลังโหลด...' : '—'}</div>
        ) : sps.map(sp => {
          const displayName = config.spDisplayNames[sp.id] || config.spDisplayNames[sp.name] || sp.name
          const queueNo = spQueues[sp.name] || spQueues[sp.id] || ''
          const rowKey = rowAnimKeys[sp.name] || rowAnimKeys[sp.id] || 0
          const isSpBlinking = (bucket?: 'appt' | 'walkin') => {
            if (!config.blinkEnabled) return false
            const keys = bucket
              ? [`${sp.name}::${bucket}`, `${sp.id}::${bucket}`]
              : [sp.name, sp.id]
            return keys.some(k => blinkingSPs.has(k))
          }
          const nameFor = (raw: string) => raw && config.maskLastName ? maskName(raw) : raw
          const renderQueueContent = (no: string, patientName: string, fontVw: number, isBlinkingCell: boolean) => {
            if (!no) return <span className="qd-dash">—</span>
            const badge = extractBadge(no)
            return (
              <div className={`qd-queue-cell ${animClass}`}>
                {patientName ? (
                  <>
                    <span className="qd-queue-no-small" style={{ color: config.queueColor, ...textBlinkStyle(isBlinkingCell) }}>{badge && <span className="qd-badge-inline">{badge}</span>}{no}</span>
                    <span className="qd-patient-name-main" style={{ color: config.queueColor, fontSize: `${fontVw * 0.65}vw` }}>{patientName}</span>
                  </>
                ) : (
                  <>
                    {badge && <span className="qd-badge">{badge}</span>}
                    <span className="qd-queue-no" style={{ color: config.queueColor, fontSize: `${fontVw}vw`, ...textBlinkStyle(isBlinkingCell) }}>{no}</span>
                  </>
                )}
              </div>
            )
          }
          const blinkBgStyle = (on: boolean) => on && config.blinkTarget !== 'text' ? ({
            animation: `qd-blink-anim ${config.blinkSpeed}ms step-end ${config.blinkCount}`,
            '--qd-blink-color': config.blinkColor,
            '--qd-queue-bg': config.queueBg,
          } as React.CSSProperties) : {}
          return (
            <div key={sp.id} className="qd-row" style={{ borderBottom: border }}>
              {config.spColumnVisible && (
                <div className="qd-td qd-td-sp" style={{ width: config.spColumnWidth, minWidth: config.spColumnWidth, background: colColor?.spBg || config.spColumnBg, color: colColor?.spColor || config.spColumnColor, fontSize: `${config.spFontSize}vw`, borderRight: border }}>
                  {displayName}
                </div>
              )}
              {config.splitVisitType ? (
                <div key={`q-${rowKey}`} className="qd-td qd-td-queue qd-td-queue-split" style={{ background: colColor?.queueBg || config.queueBg }}>
                  {(() => {
                    const apptNo = spQueuesByVisit[sp.name]?.appt || spQueuesByVisit[sp.id]?.appt || ''
                    const walkinNo = spQueuesByVisit[sp.name]?.walkin || spQueuesByVisit[sp.id]?.walkin || ''
                    const apptName = config.ttsShowName ? nameFor(spNamesByVisit[sp.name]?.appt || spNamesByVisit[sp.id]?.appt || '') : ''
                    const walkinName = config.ttsShowName ? nameFor(spNamesByVisit[sp.name]?.walkin || spNamesByVisit[sp.id]?.walkin || '') : ''
                    const apptBlinking = !!apptNo && isSpBlinking('appt')
                    const walkinBlinking = !!walkinNo && isSpBlinking('walkin')
                    // คอลัมน์ยิ่งเยอะ ความกว้างต่อคอลัมน์ยิ่งแคบ (qd-main flex:1 แบ่งเท่ากัน) — ลดฐาน
                    // font ตามจำนวนคอลัมน์ก่อน แล้วค่อยหด (fitQueueFontSize) ตามความยาวของเลขคิวแต่ละฝั่ง
                    // ไม่งั้นแถบนัด/ไม่นัดที่แบ่งครึ่งคอลัมน์อีกชั้นจะล้นทับกันเมื่อตั้งค่าหลายคอลัมน์
                    const splitBaseVw = (config.fontSize * 0.75) / Math.max(config.numColumns, 1)
                    return (
                      <>
                        <div className="qd-queue-split-half" style={{ background: colColor?.queueBgAppt || colColor?.queueBg || config.queueBgAppt || config.queueBg, borderRight: border, ...blinkBgStyle(apptBlinking) }}>
                          {renderQueueContent(apptNo, apptName, fitQueueFontSize(apptNo, splitBaseVw), apptBlinking)}
                        </div>
                        <div className="qd-queue-split-half" style={{ background: colColor?.queueBgWalkin || colColor?.queueBg || config.queueBgWalkin || config.queueBg, ...blinkBgStyle(walkinBlinking) }}>
                          {renderQueueContent(walkinNo, walkinName, fitQueueFontSize(walkinNo, splitBaseVw), walkinBlinking)}
                        </div>
                      </>
                    )
                  })()}
                </div>
              ) : (
                <div key={`q-${rowKey}`} className="qd-td qd-td-queue" style={{ background: colColor?.queueBg || config.queueBg, ...blinkBgStyle(!!queueNo && isSpBlinking()) }}>
                  {renderQueueContent(queueNo, config.ttsShowName ? nameFor(spNames[sp.name] || spNames[sp.id] || '') : '', config.fontSize, !!queueNo && isSpBlinking())}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )}

  // ─── Callboard layout: big "currently called" block + per-channel rows + upcoming preview ───
  // ส่วนที่ 1/2 มีขนาดตัวอักษรแยกกัน (cbFontSize1/cbFontSize2) และทุกส่วนเว้นช่องไฟระหว่างกัน
  const textBlinkStyle = (on: boolean): React.CSSProperties =>
    on && config.blinkTarget === 'text'
      ? { animation: `qd-blink-text ${config.blinkSpeed}ms step-end ${config.blinkCount}` }
      : {}

  const renderCallboard = () => {
    // splitVisitType เก็บสถานะกระพริบด้วย key รวม sp+bucket (sp::appt / sp::walkin) ไม่ใช่ sp เฉยๆ —
    // ส่วนที่ 1 แสดงคิวล่าสุดที่เรียกรวมทุกประเภท จึงต้องเช็คทั้ง key เปล่าและ key ทั้งสอง bucket
    const cbIsBlinking = config.blinkEnabled && !!lastCalled && (
      blinkingSPs.has(lastCalled.sp) || blinkingSPs.has(`${lastCalled.sp}::appt`) || blinkingSPs.has(`${lastCalled.sp}::walkin`)
    )
    const cbRawName = lastCalled && config.ttsShowName ? lastCalled.queueName : ''
    const cbPatientName = cbRawName && config.maskLastName ? maskName(cbRawName) : cbRawName
    const cbBadge = lastCalled?.queueNo ? extractBadge(lastCalled.queueNo) : null
    const upcoming = waitingQueues.slice(0, config.upcomingCount)
    const cbHeaderFontSize = `${config.cbHeaderFontSize}px`

    return (
      <div className="qd-cb-wrap">
        {config.showCbLeft && (
        <div className="qd-cb-left" style={{ flex: `0 0 ${config.cbLeftSize}%` }}>
          <div className="qd-cb1-thead" style={{ background: config.tableHeaderBg, color: config.tableHeaderColor, height: config.cbHeaderHeight, fontSize: cbHeaderFontSize }}>
            {config.cbHeader1}
          </div>
          <div key={`cb-big-${lastCalled?.animKey || 0}`} className="qd-cb-big" style={{
            background: config.cbBg1,
            border: `${config.borderWidth}px solid ${config.borderColor}`,
            ...(cbIsBlinking && config.blinkTarget !== 'text' ? {
              animation: `qd-blink-anim-cb1 ${config.blinkSpeed}ms step-end ${config.blinkCount}`,
            } as React.CSSProperties : {})
          }}>
            {lastCalled?.queueNo ? (
              <div key={`cb-${lastCalled.animKey}`} className={`qd-cb-big-cell ${animClass}`}>
                {cbBadge && <span className="qd-badge qd-cb-badge">{cbBadge}</span>}
                <span className="qd-cb-queue-no" style={{ color: config.queueColor, fontSize: `${fitQueueFontSize(lastCalled.queueNo, config.cbFontSize1)}vw`, ...textBlinkStyle(cbIsBlinking) }}>
                  {lastCalled.queueNo}
                </span>
                {cbPatientName && (
                  <span className="qd-cb-patient-name" style={{ color: config.queueColor }}>{cbPatientName}</span>
                )}
                <span className="qd-cb-sp-label" style={{ background: config.tableHeaderBg, color: config.tableHeaderColor, fontSize: `${config.cbSpLabelFontSize}vw` }}>
                  {lastCalled.sp}
                </span>
              </div>
            ) : (
              <span className="qd-dash qd-cb-dash">รอเรียกคิว</span>
            )}
          </div>

          {config.showUpcoming && (
            <div className="qd-cb-upcoming" style={{ background: config.rightPanelBg }}>
              <div className="qd-cb-upcoming-hd" style={{ background: config.rightPanelHeaderBg, color: config.rightPanelHeaderColor }}>
                คิวถัดไป
              </div>
              <div className="qd-cb-upcoming-list">
                {upcoming.length === 0 ? (
                  <span className="qd-cb-upcoming-empty">— ไม่มีคิวรอ —</span>
                ) : upcoming.map(q => (
                  <div key={q.vn} className="qd-cb-upcoming-item" style={{ borderColor: config.borderColor }}>
                    <span className="qd-cb-upcoming-no">{q.queue_slot || q.queue_no}</span>
                    {q.department && <span className="qd-cb-upcoming-dept">{q.department}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        )}

        {/* ส่วนที่ 2: ช่องบริการ — แบ่งได้หลายคอลัมน์ (ตั้งค่าที่ "การจัดเรียงคอลัมน์") หัวคอลัมน์ + แถวแยกกล่อง "ช่อง" กับ "คิว" เป็นสี่เหลี่ยมขอบมน เว้นช่องไฟ ~2mm */}
        <div className="qd-cb2-multi">
          {columnGroups.every(g => g.length === 0) ? (
            <div className="qd-cb2-col" style={{ position: 'relative' }}>
              <div className="qd-col-resizer" style={{ left: config.spColumnWidth }} onMouseDown={startResize} title="ลากเพื่อปรับความกว้าง" />
              <div className="qd-empty">{servicePoints.length === 0 ? 'กำลังโหลด...' : '—'}</div>
            </div>
          ) : columnGroups.map((sps, colIdx) => {
            const colColor = config.numColumns > 1 ? config.columnColors[String(colIdx + 1)] : undefined
            const colHeaderText = config.columnHeaderText[String(colIdx + 1)] || config.colSpHeader
            const colQueueHeaderText = config.columnQueueHeaderText[String(colIdx + 1)] || config.colQueueHeader
            return (
            <div className="qd-cb2-col" key={colIdx} style={{ position: 'relative' }}>
              {colIdx === 0 && (
                <div className="qd-col-resizer" style={{ left: config.spColumnWidth }} onMouseDown={startResize} title="ลากเพื่อปรับความกว้าง" />
              )}
              <div className="qd-cb2-thead">
                <div className="qd-cb2-th-sp" style={{ width: config.spColumnWidth, minWidth: config.spColumnWidth, height: config.cbHeaderHeight, background: config.spHeaderBg, color: config.spHeaderColor, fontSize: cbHeaderFontSize }}>
                  {colHeaderText}
                </div>
                <div className="qd-cb2-th-queue" style={{ height: config.cbHeaderHeight, background: config.tableHeaderBg, color: config.tableHeaderColor, fontSize: cbHeaderFontSize }}>
                  {config.splitVisitType ? (
                    <div className="qd-th-queue-split">
                      <span className="qd-th-queue-split-half">คิวนัด</span>
                      <span className="qd-th-queue-split-half">คิวไม่นัด</span>
                    </div>
                  ) : colQueueHeaderText}
                </div>
              </div>
              <div className="qd-cb2-wrap">
                {sps.map(sp => {
                  const displayName = config.spDisplayNames[sp.id] || config.spDisplayNames[sp.name] || sp.name
                  const queueNo = spQueues[sp.name] || spQueues[sp.id] || ''
                  const rowKey = rowAnimKeys[sp.name] || rowAnimKeys[sp.id] || 0
                  const isSpBlinking = (bucket?: 'appt' | 'walkin') => {
                    if (!config.blinkEnabled) return false
                    const keys = bucket
                      ? [`${sp.name}::${bucket}`, `${sp.id}::${bucket}`]
                      : [sp.name, sp.id]
                    return keys.some(k => blinkingSPs.has(k))
                  }
                  const boxBorder = `${config.borderWidth}px solid ${config.borderColor}`
                  const renderQueueNo = (no: string, fontBaseVw: number, isBlinkingCell: boolean) => {
                    const fs = no ? fitQueueFontSize(no, fontBaseVw) : fontBaseVw * 0.6
                    return (
                      <div key={`ch-${rowKey}`} className={`qd-cb2-queue-no ${animClass}`}
                        style={{ color: config.queueColor, fontSize: `${fs}vw`, ...textBlinkStyle(isBlinkingCell) }}>
                        {no || <span className="qd-dash" style={{ fontSize: 'inherit' }}>—</span>}
                      </div>
                    )
                  }
                  const blinkBgStyle = (on: boolean) => on && config.blinkTarget !== 'text' ? ({
                    animation: `qd-blink-anim-cb2 ${config.blinkSpeed}ms step-end ${config.blinkCount}`,
                  } as React.CSSProperties) : {}
                  return (
                    <div key={sp.id} className="qd-cb2-row">
                      <div className="qd-cb2-sp-box" style={{
                        width: config.spColumnWidth, minWidth: config.spColumnWidth,
                        background: colColor?.spBg || config.spColumnBg, color: colColor?.spColor || config.spColumnColor,
                        border: boxBorder, fontSize: `${config.cbSpFontSize2}vw`,
                      }}>
                        {displayName}
                      </div>
                      {config.splitVisitType ? (
                        <div key={`qbox-${rowKey}`} className="qd-cb2-queue-box qd-cb2-queue-box-split" style={{ background: colColor?.queueBg || config.cbBg2, border: boxBorder }}>
                          {(() => {
                            const apptNo = spQueuesByVisit[sp.name]?.appt || spQueuesByVisit[sp.id]?.appt || ''
                            const walkinNo = spQueuesByVisit[sp.name]?.walkin || spQueuesByVisit[sp.id]?.walkin || ''
                            const apptBlinking = !!apptNo && isSpBlinking('appt')
                            const walkinBlinking = !!walkinNo && isSpBlinking('walkin')
                            return (
                              <>
                                <div className="qd-cb2-queue-split-half" style={{ background: colColor?.queueBgAppt || colColor?.queueBg || config.cbBg2Appt || config.cbBg2, borderRight: boxBorder, ...blinkBgStyle(apptBlinking) }}>
                                  {renderQueueNo(apptNo, config.cbFontSize2 * 0.75, apptBlinking)}
                                </div>
                                <div className="qd-cb2-queue-split-half" style={{ background: colColor?.queueBgWalkin || colColor?.queueBg || config.cbBg2Walkin || config.cbBg2, ...blinkBgStyle(walkinBlinking) }}>
                                  {renderQueueNo(walkinNo, config.cbFontSize2 * 0.75, walkinBlinking)}
                                </div>
                              </>
                            )
                          })()}
                        </div>
                      ) : (
                        <div key={`qbox-${rowKey}`} className="qd-cb2-queue-box" style={{ background: colColor?.queueBg || config.cbBg2, border: boxBorder, ...blinkBgStyle(!!queueNo && isSpBlinking()) }}>
                          {renderQueueNo(queueNo, config.cbFontSize2, !!queueNo && isSpBlinking())}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )})}
        </div>
      </div>
    )
  }

  // ─── Vertical layout: จอแนวตั้ง — กล่อง "กำลังเรียก" (หลายคิวพร้อมกัน) ด้านบน +
  // รายการ "คิวที่รอเรียก" เลื่อนได้ด้านล่าง (สไตล์เดียวกับพาเนล "เรียกแล้วไม่มา") ───
  const renderVertical = () => {
    const renderWaitingItem = (q: QueueItem) => {
      const no = String(q.queue_slot || q.queue_no || '')
      const badge = extractBadge(no)
      return (
        <div key={q.vn} className="qd-noshow-item" style={{ height: config.vtWaitingItemHeight, minHeight: config.vtWaitingItemHeight }}>
          <div className="qd-noshow-queue">
            {badge && <span className="qd-right-badge">{badge}</span>}
            <span className="qd-noshow-no" style={{ color: config.vtWaitingQueueColor, fontSize: `${config.vtWaitingFontSize}vw` }}>{no}</span>
          </div>
          {q.department && <div className="qd-noshow-sp">{q.department}</div>}
        </div>
      )
    }
    const shouldScroll = config.vtWaitingAutoScroll && waitingQueues.length > config.vtWaitingMaxItems

    return (
      <>
      <div className="qd-vt-wrap">
        {/* หมายเลข 1/2: หนึ่งคอลัมน์ต่อหนึ่งช่องบริการ (ใช้การจัดเรียงคอลัมน์เดียวกับเลย์เอาต์อื่น) —
            แต่ละช่องค้างแสดงคิวที่เรียกล่าสุดได้หลายคิวพร้อมกัน (vtCalledCount) เช่น S001 S002 S003... */}
        <div className="qd-vt-called-section">
          {columnGroups.every(g => g.length === 0) ? (
            <div className="qd-vt-called-empty">
              <span className="qd-dash qd-cb-dash">{servicePoints.length === 0 ? 'กำลังโหลด...' : 'ยังไม่ได้ตั้งค่าช่องบริการ'}</span>
            </div>
          ) : columnGroups.flatMap((sps, colIdx) => {
            const isLastCol = colIdx === columnGroups.length - 1
            const colWidth = !isLastCol ? config.vtColWidths[String(colIdx + 1)] : undefined
            const colEl = (
            <div className="qd-vt-called-col" key={`col-${colIdx}`} style={{ flex: colWidth ? `0 0 ${colWidth}px` : '1 1 0', minWidth: 0 }}>
              {sps.flatMap((sp, rowIdx) => {
                const isLastRow = rowIdx === sps.length - 1
                const rowHeight = !isLastRow ? config.vtRowHeights[sp.id] : undefined
                const displayName = config.spDisplayNames[sp.id] || config.spDisplayNames[sp.name] || sp.name
                const history = (calledHistoryBySp[sp.name] || calledHistoryBySp[sp.id] || []).slice(0, config.vtCalledCount)
                const chBlinking = config.blinkEnabled && (blinkingSPs.has(sp.name) || blinkingSPs.has(sp.id))
                const channelEl = (
                  <div className="qd-vt-called-channel" key={sp.id} style={{
                    flex: rowHeight ? `0 0 ${rowHeight}px` : '1 1 0',
                    border: config.vtChannelBorderWidth > 0 ? `${config.vtChannelBorderWidth}px solid ${config.vtChannelBorderColor}` : 'none'
                  }}>
                    <div className="qd-vt-called-channel-hd" style={{ background: config.tableHeaderBg, color: config.tableHeaderColor, height: config.vtHeaderHeight, fontSize: config.vtHeaderFontSize }}>
                      {displayName}
                    </div>
                    <div className="qd-vt-called-grid" style={{
                      background: config.vtCalledBg,
                      gap: config.vtCalledGap,
                      ...((config.vtCalledCenter || history.length === 0) ? { justifyContent: 'center', alignContent: 'center', alignItems: 'center' } : {})
                    }}>
                      {history.length === 0 ? (
                        <span className="qd-dash qd-cb-dash" style={{ fontSize: `${config.vtEmptyDashFontSize}vw`, color: config.vtEmptyDashColor }}>{config.vtEmptyDashText}</span>
                      ) : (() => {
                        // เรียงซ้าย→ขวาตามลำดับที่เรียกจริง (เก่าสุดซ้าย ล่าสุดขวา) — history เก็บล่าสุด
                        // ไว้หน้าสุด (สะดวกต่อการ .slice(0, N) เอา N รายการล่าสุด) จึงกลับลำดับตอนแสดงผล
                        const ordered = [...history].reverse()
                        return ordered.map((c, i) => {
                          const isBlinkingChip = i === ordered.length - 1 && chBlinking
                          return (
                          <div key={`${sp.id}-${c.queueNo}-${c.animKey}`}
                            className={`qd-vt-called-chip${i === ordered.length - 1 ? ` latest ${animClass}` : ''}`}
                            style={{
                              color: config.vtCalledColor,
                              background: config.vtCalledChipBg,
                              border: `${config.borderWidth}px solid ${config.vtCalledBorderColor}`,
                              fontSize: `${fitQueueFontSize(c.queueNo, config.vtCalledFontSize)}vw`,
                              ...(isBlinkingChip ? {
                                animation: `${config.blinkTarget === 'text' ? 'qd-blink-text-vt' : 'qd-blink-anim-vt'} ${config.blinkSpeed}ms step-end ${config.blinkCount}`
                              } : {})
                            }}>
                            {c.queueNo}
                          </div>
                          )
                        })
                      })()}
                    </div>
                    {config.showNoShowPanel && !config.vtNoShowHiddenSps.includes(sp.id) && !config.vtNoShowHiddenSps.includes(sp.name) && (() => {
                      // เรียงซ้าย→ขวาตามเวลาที่เรียก (เก่าสุดซ้าย ล่าสุดขวา) ให้สอดคล้องกับคิวที่กำลังเรียก
                      const chNoShowAll = filteredNoShow
                        .filter(q => normalizeSpId(q.servicePoint) === normalizeSpId(sp.id))
                        .sort((a, b) => (a.calledAt || '').localeCompare(b.calledAt || ''))
                      const shouldScroll = config.vtNoShowAutoScroll && chNoShowAll.length > config.vtNoShowMaxItems
                      // ไม่เลื่อนอัตโนมัติ: ตัดเหลือ N รายการล่าสุดตามเดิม | เลื่อนอัตโนมัติ: โชว์ครบทุกรายการแล้ววนลูป
                      const chNoShow = shouldScroll ? chNoShowAll : chNoShowAll.slice(-config.vtNoShowMaxItems)
                      const noShowH = config.vtNoShowHeights[sp.id] || config.vtNoShowDefaultHeight
                      const renderNoShowItem = (item: CallEntry, keySuffix = '') => (
                        <div className="qd-vt-ch-noshow-item" key={item.vn + keySuffix} style={{
                          background: config.vtNoShowItemBg,
                          border: config.vtNoShowItemBorderWidth > 0 ? `${config.vtNoShowItemBorderWidth}px solid ${config.vtNoShowItemBorderColor}` : 'none'
                        }}>
                          <span style={{ color: config.vtNoShowQueueColor, fontSize: `${config.vtNoShowFontSize}vw` }}>{item.queueNo}</span>
                          <span className="qd-vt-ch-noshow-time">{item.calledAt}</span>
                        </div>
                      )
                      return (
                        <>
                          <div className="qd-vt-resizer-h" title="ลากเพื่อปรับความสูงช่องไม่มา"
                            onMouseDown={startVtDragV(h => setConfig(c => ({ ...c, vtNoShowHeights: { ...c.vtNoShowHeights, [sp.id]: h } })), noShowH)} />
                          <div className="qd-vt-ch-noshow" style={{ background: config.vtNoShowBg, height: noShowH, minHeight: noShowH }}>
                            <div className="qd-vt-ch-noshow-hd" style={{ background: config.vtNoShowHeaderBg, color: config.vtNoShowHeaderColor, height: config.vtNoShowHeaderHeight, fontSize: config.vtNoShowHeaderFontSize }}>
                              {config.vtNoShowLabel}
                              {chNoShowAll.length > 0 && <span className="qd-right-count">{chNoShowAll.length}</span>}
                            </div>
                            <div className="qd-vt-ch-noshow-body">
                              {chNoShow.length === 0 ? (
                                <span className="qd-vt-ch-noshow-empty">ไม่มีรายการ</span>
                              ) : !shouldScroll ? (
                                chNoShow.map(item => renderNoShowItem(item))
                              ) : (
                                <div className="qd-vt-ch-noshow-scroll-track" style={{ animationDuration: `${config.vtNoShowScrollSpeed}s` }}>
                                  <div className="qd-vt-ch-noshow-scroll-group">{chNoShow.map(item => renderNoShowItem(item))}</div>
                                  <div className="qd-vt-ch-noshow-scroll-group" aria-hidden="true">{chNoShow.map(item => renderNoShowItem(item, '-dup'))}</div>
                                </div>
                              )}
                            </div>
                          </div>
                        </>
                      )
                    })()}
                  </div>
                )
                if (isLastRow) return [channelEl]
                return [channelEl, (
                  <div className="qd-vt-resizer-h" key={`rsz-h-${sp.id}`} title="ลากเพื่อปรับความสูง"
                    onMouseDown={startVtDragV(h => setConfig(c => ({ ...c, vtRowHeights: { ...c.vtRowHeights, [sp.id]: h } })))} />
                )]
              })}
            </div>
            )
            if (isLastCol) return [colEl]
            return [colEl, (
              <div className="qd-vt-resizer" key={`rsz-${colIdx}`} title="ลากเพื่อปรับความกว้างคอลัมน์"
                onMouseDown={startVtDrag(w => setConfig(c => ({ ...c, vtColWidths: { ...c.vtColWidths, [String(colIdx + 1)]: w } })))} />
            )]
          })}
        </div>
      </div>

        {/* คิวที่รอเรียก — อยู่ทางขวาของคิวที่กำลังเรียก ก่อนถึงแผง "เรียกแล้วไม่มา" */}
        {config.vtShowWaiting && (
          <div className="qd-right qd-vt-waiting" style={{ background: config.vtWaitingBg, width: config.vtWaitingWidth, minWidth: config.vtWaitingWidth }}>
            <div className="qd-right-hd" style={{ background: config.vtWaitingHeaderBg, color: config.vtWaitingHeaderColor, fontSize: config.vtWaitingHeaderFontSize, height: config.vtWaitingHeaderHeight }}>
              {config.vtWaitingLabel}
              {waitingQueues.length > 0 && <span className="qd-right-count">{waitingQueues.length}</span>}
            </div>
            <div className="qd-right-body">
              {waitingQueues.length === 0 ? (
                <span className="qd-right-empty">ไม่มีคิวรอ</span>
              ) : !shouldScroll ? (
                <div className="qd-noshow-list">{waitingQueues.slice(0, config.vtWaitingMaxItems).map(renderWaitingItem)}</div>
              ) : (
                <div className="qd-noshow-scroll-track" style={{ animationDuration: `${Math.max(1, config.vtWaitingScrollSpeed) * waitingQueues.length}s` }}>
                  <div className="qd-noshow-list">{waitingQueues.map(renderWaitingItem)}</div>
                  <div className="qd-noshow-list" aria-hidden="true">{waitingQueues.map(q => renderWaitingItem({ ...q, vn: `${q.vn}-dup` }))}</div>
                </div>
              )}
            </div>
          </div>
        )}
        {config.vtShowWaiting && (
          <div className="qd-vt-resizer" title="ลากเพื่อปรับความกว้าง"
            onMouseDown={startVtDrag(w => setConfig(c => ({ ...c, vtWaitingWidth: w })))} />
        )}
      </>
    )
  }

  // แบ่ง visibleSPs ตาม spColumns แล้ว sort ตาม spRows
  const columnGroups: (typeof visibleSPs)[] = Array.from({ length: config.numColumns }, () => [])
  visibleSPs.forEach(sp => {
    const col = (config.spColumns[sp.id] ?? config.spColumns[sp.name] ?? 1)
    const idx = Math.min(Math.max(col - 1, 0), config.numColumns - 1)
    columnGroups[idx].push(sp)
  })
  columnGroups.forEach(group => {
    group.sort((a, b) => {
      const ra = config.spRows[a.id] ?? config.spRows[a.name] ?? 999
      const rb = config.spRows[b.id] ?? config.spRows[b.name] ?? 999
      return ra - rb
    })
  })

  return (
    <div className="qd-root" style={{ fontFamily: fontFace }}>
      {/* Inject actual blink colors — var() in @keyframes not supported on Android WebView.
          Callboard's ส่วนที่ 1/2 have independent backgrounds (cbBg1/cbBg2), so each needs its own keyframe. */}
      <style>{`
        @keyframes qd-blink-anim { 0%,100%{background-color:${config.blinkColor};} 50%{background-color:${config.queueBg};} }
        @keyframes qd-blink-anim-cb1 { 0%,100%{background-color:${config.blinkColor};} 50%{background-color:${config.cbBg1};} }
        @keyframes qd-blink-anim-cb2 { 0%,100%{background-color:${config.blinkColor};} 50%{background-color:${config.cbBg2};} }
        @keyframes qd-blink-anim-vt { 0%,100%{background-color:${config.blinkColor};} 50%{background-color:${config.vtCalledChipBg};} }
        @keyframes qd-blink-text { 0%,100%{color:${config.blinkColor};} 50%{color:${config.queueColor};} }
        @keyframes qd-blink-text-vt { 0%,100%{color:${config.blinkColor};} 50%{color:${config.vtCalledColor};} }
      `}</style>

      {/* ─── HEADER ──────────────────────────────────────────── */}
      <header className="qd-header" style={{ background: config.headerBg, color: config.headerTextColor }}>
        <span className="qd-title" style={{ fontSize: config.titleFontSize, color: config.titleColor }}>
          {config.displayConfigId ? (
            <>
              📺 {config.displayConfigName || config.displayConfigId}
              {config.displayChannels.length > 0 && <span style={{ opacity: 0.7, fontWeight: 400, marginLeft: 5 }}>({config.displayChannels.length} ช่อง)</span>}
            </>
          ) : config.title}
          {config.displayStation && <span className="qd-station-tag">{config.displayStation}</span>}
        </span>
        {/* ข้อความกำหนดเองได้ — แสดงตรงพื้นที่ว่างกึ่งกลางแถบหัว ระหว่างชื่อจอกับปุ่มควบคุม */}
        {config.customMessageText && (
          <div className="qd-header-custom-message" style={{ fontSize: `${config.customMessageFontSize}vw`, color: config.customMessageColor }}>
            {config.customMessageText}
          </div>
        )}
        <div className="qd-controls">
          {config.showClock && (
            <span className="qd-clock" style={{ color: config.clockColor }}>
              {clock.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          )}
          <button
            className={`qd-hdr-btn qd-sound-btn${config.soundEnabled ? ' on' : ''}`}
            onClick={() => setConfig(c => ({ ...c, soundEnabled: !c.soundEnabled }))}
          >
            {config.soundEnabled ? '🔊' : '🔇'} เสียง
          </button>
          <div className="qd-fs-ctrl">
            <button onClick={() => setConfig(c => ({ ...c, fontSize: Math.max(2, +(c.fontSize - 0.5).toFixed(1)) }))}>−</button>
            <span>{config.fontSize.toFixed(1)}</span>
            <button onClick={() => setConfig(c => ({ ...c, fontSize: Math.min(20, +(c.fontSize + 0.5).toFixed(1)) }))}>+</button>
          </div>
          <button
            className={`qd-hdr-btn${config.showNoShowPanel ? ' on' : ''}`}
            onClick={() => setConfig(c => ({ ...c, showNoShowPanel: !c.showNoShowPanel }))}
            title={config.showNoShowPanel ? 'ซ่อนคิวไม่มา' : 'แสดงคิวไม่มา'}
            style={{ background: config.showNoShowPanel ? 'rgba(239,83,80,0.25)' : 'rgba(255,255,255,0.1)' }}
          >
            {config.showNoShowPanel ? '🔴' : '⚫'} ไม่มา
          </button>
          {config.layout !== 'vertical' && <button
            className={`qd-hdr-btn${config.showLabXrayPanel ? ' on' : ''}`}
            onClick={() => setConfig(c => ({ ...c, showLabXrayPanel: !c.showLabXrayPanel }))}
            title={config.showLabXrayPanel ? 'ซ่อนรอผล Lab/X-ray' : 'แสดงรอผล Lab/X-ray'}
            style={{ background: config.showLabXrayPanel ? 'rgba(255,167,38,0.25)' : 'rgba(255,255,255,0.1)' }}
          >
            {config.showLabXrayPanel ? '🧪' : '⚫'} Lab/Xray
          </button>}
          <button
            className="qd-hdr-btn"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'ออกจากเต็มจอ' : 'แสดงเต็มจอ'}
          >
            {isFullscreen ? '⛶ ออกเต็มจอ' : '⛶ เต็มจอ'}
          </button>
          <button className="qd-hdr-btn" onClick={openSettings}>⚙ ตั้งค่าหน้าจอ</button>
        </div>
      </header>

      {/* ─── BODY ────────────────────────────────────────────── */}
      <div className={`qd-body${config.layout === 'callboard' ? ' qd-body-callboard' : ''}${config.layout === 'vertical' ? ' qd-body-vertical' : ''}`}>

        {/* ── Main content: table columns, callboard, or vertical ── */}
        {config.layout === 'callboard'
          ? renderCallboard()
          : config.layout === 'vertical'
            ? renderVertical()
            : columnGroups.map((sps, colIdx) => renderColumn(sps, colIdx))}

        {/* ── Right panel: เรียกแล้วไม่มา (ตาราง/บอร์ดเรียกคิวเท่านั้น — จอแนวตั้งแยกแสดงต่อช่องในกล่อง
             ช่องบริการเองแล้ว ใช้ field ชุด vtNoShowXXX ของตัวเอง ไม่ใช้พาเนลรวมนี้ เพื่อไม่ให้การ
             ปรับแต่งที่จอแนวตั้งกระทบเลย์เอาต์อื่นที่ใช้พาเนลรวมนี้ร่วมกัน) ── */}
        {config.layout !== 'vertical' && (config.showNoShowPanel || config.showLabXrayPanel) && <div
          className="qd-right"
          style={{ width: config.rightPanelWidth, minWidth: config.rightPanelWidth }}
        >
          {config.showNoShowPanel && <div className="qd-right-section" style={{ background: config.rightPanelBg }}>
            <div className="qd-right-hd" style={{ background: config.rightPanelHeaderBg, color: config.rightPanelHeaderColor, fontSize: config.rightPanelHeaderFontSize }}>
              {config.rightPanelLabel}
              {filteredNoShow.length > 0 && (
                <span className="qd-right-count">{filteredNoShow.length}</span>
              )}
            </div>
            <div className="qd-right-body">
              {filteredNoShow.length === 0 ? (
                <span className="qd-right-empty" style={{ fontSize: config.rightPanelEmptyFontSize, color: config.rightPanelEmptyColor }}>{config.rightPanelEmptyText}</span>
              ) : (() => {
                const sorted = [...filteredNoShow].sort((a, b) => (b.calledAt || '').localeCompare(a.calledAt || ''))
                const renderItem = (item: CallEntry) => {
                  const badge = extractBadge(item.queueNo)
                  return (
                    <div key={item.vn} className="qd-noshow-item"
                      style={{ height: config.noShowItemHeight, minHeight: config.noShowItemHeight }}>
                      <div className="qd-noshow-queue">
                        {badge && <span className="qd-right-badge">{badge}</span>}
                        <span className="qd-noshow-no" style={{ color: config.rightPanelQueueColor, fontSize: `${config.rightPanelFontSize}vw` }}>
                          {item.queueNo}
                        </span>
                      </div>
                      <div className="qd-noshow-meta">
                        <span className="qd-noshow-sp-badge">{item.servicePoint}</span>
                        <span className="qd-noshow-time">{item.calledAt}</span>
                      </div>
                    </div>
                  )
                }
                // "จำนวนแสดงสูงสุด" is the window size (how many the screen is sized to hold at
                // once). Scrolling kicks in exactly when there are more no-show entries than that —
                // never when everything already fits within the configured window.
                const shouldScroll = config.rightPanelAutoScroll && sorted.length > config.rightPanelMaxItems
                if (!shouldScroll) {
                  return <div className="qd-noshow-list">{sorted.slice(0, config.rightPanelMaxItems).map(renderItem)}</div>
                }
                // Seamless vertical loop: render the full list twice back-to-back and animate
                // translateY from 0 to -50% (the point where copy #2 lines up with where copy #1
                // started), so the loop restart is invisible.
                return (
                  <div className="qd-noshow-scroll-track" style={{ animationDuration: `${config.rightPanelScrollSpeed}s` }}>
                    <div className="qd-noshow-list">{sorted.map(renderItem)}</div>
                    <div className="qd-noshow-list" aria-hidden="true">{sorted.map(item => renderItem({ ...item, vn: `${item.vn}-dup` }))}</div>
                  </div>
                )
              })()}
            </div>
          </div>}
          {config.showLabXrayPanel && <div className="qd-right-section" style={{ background: config.labXrayPanelBg }}>
            <div className="qd-right-hd" style={{ background: config.labXrayPanelHeaderBg, color: config.labXrayPanelHeaderColor, fontSize: config.labXrayPanelHeaderFontSize }}>
              {config.labXrayPanelLabel}
              {filteredLabXrayPending.length > 0 && (
                <span className="qd-right-count">{filteredLabXrayPending.length}</span>
              )}
            </div>
            <div className="qd-right-body">
              {filteredLabXrayPending.length === 0 ? (
                <span className="qd-right-empty" style={{ fontSize: config.labXrayPanelEmptyFontSize, color: config.labXrayPanelEmptyColor }}>{config.labXrayPanelEmptyText}</span>
              ) : (() => {
                const renderItem = (item: LabXrayPendingItem) => {
                  const badge = extractBadge(item.queueNo)
                  return (
                    <div key={item.vn} className="qd-noshow-item"
                      style={{ height: config.labXrayItemHeight, minHeight: config.labXrayItemHeight }}>
                      <div className="qd-noshow-queue">
                        {badge && <span className="qd-right-badge">{badge}</span>}
                        <span className="qd-noshow-no" style={{ color: config.labXrayPanelQueueColor, fontSize: `${config.labXrayPanelFontSize}vw` }}>
                          {item.queueNo}
                        </span>
                      </div>
                      <div className="qd-noshow-meta">
                        <span className="qd-noshow-sp-badge">{item.servicePoint}</span>
                        <span className="qd-noshow-time">{item.queueName}</span>
                      </div>
                    </div>
                  )
                }
                const shouldScroll = config.labXrayPanelAutoScroll && filteredLabXrayPending.length > config.labXrayPanelMaxItems
                if (!shouldScroll) {
                  return <div className="qd-noshow-list">{filteredLabXrayPending.slice(0, config.labXrayPanelMaxItems).map(renderItem)}</div>
                }
                return (
                  <div className="qd-noshow-scroll-track" style={{ animationDuration: `${Math.max(1, config.labXrayPanelScrollSpeed) * filteredLabXrayPending.length}s` }}>
                    <div className="qd-noshow-list">{filteredLabXrayPending.map(renderItem)}</div>
                    <div className="qd-noshow-list" aria-hidden="true">{filteredLabXrayPending.map(item => renderItem({ ...item, vn: `${item.vn}-dup` }))}</div>
                  </div>
                )
              })()}
            </div>
          </div>}
        </div>}
      </div>

      {/* ─── FOOTER ──────────────────────────────────────────── */}
      {config.showFooter && (
        <footer className="qd-footer" style={{ background: config.footerBg, color: config.footerTextColor, height: config.footerHeight }}>
          <div className="qd-marquee" style={marqueeStyle}><span>{config.marqueeText}</span></div>
        </footer>
      )}

      {/* ─── SETTINGS PANEL ──────────────────────────────────── */}
      {showSettings && (
        <div className="qd-overlay">
          <div className="qd-panel" onClick={e => e.stopPropagation()}
            style={{ fontFamily: fontFace, transform: `translate(${panelOffset.x}px, ${panelOffset.y}px)` }}>
            <div className="qd-panel-hd" onMouseDown={startPanelDrag} title="ลากเพื่อขยับตำแหน่งหน้าต่าง">
              <h3>⚙ ตั้งค่าการแสดงผล</h3>
              <button className="qd-panel-close" onClick={closeSettingsWithoutSaving}>✕</button>
            </div>
            <div className="qd-panel-body">

              {/* ── รูปแบบจอแสดงผล ── */}
              <SSec>รูปแบบจอแสดงผล</SSec>
              <SRow label="เลย์เอาต์">
                <div className="qd-radio-group">
                  <label className="qd-radio-label">
                    <input type="radio" name="qd-layout" value="table"
                      checked={config.layout === 'table'}
                      onChange={() => setConfig(c => ({ ...c, layout: 'table' }))} />
                    ตาราง
                  </label>
                  <label className="qd-radio-label">
                    <input type="radio" name="qd-layout" value="callboard"
                      checked={config.layout === 'callboard'}
                      onChange={() => setConfig(c => ({ ...c, layout: 'callboard' }))} />
                    บอร์ดเรียกคิว
                  </label>
                  <label className="qd-radio-label">
                    <input type="radio" name="qd-layout" value="vertical"
                      checked={config.layout === 'vertical'}
                      onChange={() => setConfig(c => ({ ...c, layout: 'vertical' }))} />
                    จอแนวตั้ง (คิวรอเรียก)
                  </label>
                </div>
              </SRow>
              {config.layout !== 'vertical' && (
                <SRow label="แยกคอลัมน์หมายเลขที่เรียก เป็นคิวนัด / คิวไม่นัด" hint="ตาราง: แยกคอลัมน์ขวา | บอร์ดเรียกคิว: แยกกล่อง ส่วนที่ 2 (ช่องบริการ)">
                  <Tog checked={config.splitVisitType} onChange={v => setConfig(c => ({ ...c, splitVisitType: v }))} />
                </SRow>
              )}
              {config.layout === 'vertical' && <>
                <SSec>คิวที่กำลังเรียก (กล่องช่องรับยา)</SSec>
                <SRow label={`จำนวนคิวค้างแสดงต่อช่อง: ${config.vtCalledCount} คิว`} hint='แต่ละช่องบริการจะค้างแสดงคิวที่เรียกล่าสุดได้หลายคิว เช่น S001 S002 S003... เพื่อให้คนไข้มายืนรอหน้าช่องทัน — กรณีมีหลายช่อง ตั้งจำนวนคอลัมน์ได้ด้านล่าง'>
                  <input type="range" min="1" max="10" step="1" value={config.vtCalledCount}
                    onChange={e => setConfig(c => ({ ...c, vtCalledCount: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
                <SRow label="สีพื้นหลัง กล่องคิวที่กำลังเรียก" hint="พื้นหลังรวมของกล่อง (พื้นที่รอบๆ คิวแต่ละใบ)">
                  <CInput value={config.vtCalledBg} onChange={v => setConfig(c => ({ ...c, vtCalledBg: v }))} />
                </SRow>
                <SRow label="สีพื้นหลังคิวแต่ละใบ (chip)" hint="พื้นหลังของตัวเลขคิวแต่ละใบ — ตั้งให้ต่างจากพื้นกล่องด้านบนได้">
                  <CInput value={config.vtCalledChipBg} onChange={v => setConfig(c => ({ ...c, vtCalledChipBg: v }))} />
                </SRow>
                <SRow label="สีตัวเลขคิวที่กำลังเรียก">
                  <CInput value={config.vtCalledColor} onChange={v => setConfig(c => ({ ...c, vtCalledColor: v }))} />
                </SRow>
                <SRow label="สีขอบคิวแต่ละใบ (chip)" hint="สีขอบของตัวเลขคิวแต่ละใบที่แสดงอยู่ในกล่อง">
                  <CInput value={config.vtCalledBorderColor} onChange={v => setConfig(c => ({ ...c, vtCalledBorderColor: v }))} />
                </SRow>
                <SRow label="สีขอบกล่องช่องรับยาทั้งกล่อง" hint="กรอบรอบกล่องทั้งใบ (หัวข้อ + คิวที่เรียก + ไม่มา) — ตั้งความหนาเป็น 0 เพื่อไม่แสดงกรอบ">
                  <CInput value={config.vtChannelBorderColor} onChange={v => setConfig(c => ({ ...c, vtChannelBorderColor: v }))} />
                </SRow>
                <SRow label={`ความหนาขอบกล่องช่องรับยา: ${config.vtChannelBorderWidth}px`}>
                  <input type="range" min="0" max="12" step="1" value={config.vtChannelBorderWidth}
                    onChange={e => setConfig(c => ({ ...c, vtChannelBorderWidth: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
                <SRow label={`ขนาดตัวอักษรคิวที่กำลังเรียก: ${config.vtCalledFontSize}vw`}>
                  <input type="range" min="1" max="24" step="0.5" value={config.vtCalledFontSize}
                    onChange={e => setConfig(c => ({ ...c, vtCalledFontSize: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
                <SRow label={`ระยะห่างระหว่างคิวแต่ละใบ: ${config.vtCalledGap}px`} hint="ลากแถบ หรือพิมพ์ตัวเลขเองได้ไม่จำกัด">
                  <div className="qd-slider-with-number">
                    <input type="range" min="0" max="60" step="1" value={Math.min(config.vtCalledGap, 60)}
                      onChange={e => setConfig(c => ({ ...c, vtCalledGap: Number(e.target.value) }))}
                      className="qd-slider" />
                    <input type="number" min="0" value={config.vtCalledGap}
                      onChange={e => setConfig(c => ({ ...c, vtCalledGap: Math.max(0, Number(e.target.value) || 0) }))}
                      className="input qd-slider-number" />
                  </div>
                </SRow>
                <SRow label="จัดคิวที่เรียกไว้กึ่งกลางกล่อง" hint="ปิด = ชิดซ้ายบนตามลำดับที่เรียก (ค่าเริ่มต้น) | เปิด = จัดกลุ่มไว้กึ่งกลางกล่องเสมอ">
                  <Tog checked={config.vtCalledCenter} onChange={v => setConfig(c => ({ ...c, vtCalledCenter: v }))} />
                </SRow>
                <SRow label="ข้อความตอนยังไม่เรียกคิว" hint="ข้อความที่แสดงแทนในช่อง ก่อนมีการเรียกคิวครั้งแรก">
                  <input type="text" value={config.vtEmptyDashText}
                    onChange={e => setConfig(c => ({ ...c, vtEmptyDashText: e.target.value }))}
                    className="input" />
                </SRow>
                <SRow label={`ขนาดตัวอักษรข้อความตอนยังไม่เรียกคิว: ${config.vtEmptyDashFontSize}vw`} hint="ลากแถบ หรือพิมพ์ตัวเลขเองได้ไม่จำกัด">
                  <div className="qd-slider-with-number">
                    <input type="range" min="1" max="24" step="0.5" value={Math.min(config.vtEmptyDashFontSize, 24)}
                      onChange={e => setConfig(c => ({ ...c, vtEmptyDashFontSize: Number(e.target.value) }))}
                      className="qd-slider" />
                    <input type="number" min="0.5" step="0.5" value={config.vtEmptyDashFontSize}
                      onChange={e => setConfig(c => ({ ...c, vtEmptyDashFontSize: Math.max(0.5, Number(e.target.value) || 0.5) }))}
                      className="input qd-slider-number" />
                  </div>
                </SRow>
                <SRow label="สีข้อความตอนยังไม่เรียกคิว">
                  <CInput value={config.vtEmptyDashColor} onChange={v => setConfig(c => ({ ...c, vtEmptyDashColor: v }))} />
                </SRow>
                <SRow label={`ขนาดตัวอักษรหัวข้อช่องรับยา: ${config.vtHeaderFontSize}px`} hint="ลากแถบ หรือพิมพ์ตัวเลขเองได้ไม่จำกัด">
                  <div className="qd-slider-with-number">
                    <input type="range" min="8" max="120" step="1" value={Math.min(config.vtHeaderFontSize, 120)}
                      onChange={e => setConfig(c => ({ ...c, vtHeaderFontSize: Number(e.target.value) }))}
                      className="qd-slider" />
                    <input type="number" min="1" value={config.vtHeaderFontSize}
                      onChange={e => setConfig(c => ({ ...c, vtHeaderFontSize: Math.max(1, Number(e.target.value) || 1) }))}
                      className="input qd-slider-number" />
                  </div>
                </SRow>
                <SRow label={`ความสูงหัวข้อช่องรับยา: ${config.vtHeaderHeight}px`} hint="ลากแถบ หรือพิมพ์ตัวเลขเองได้ไม่จำกัด">
                  <div className="qd-slider-with-number">
                    <input type="range" min="18" max="400" step="2" value={Math.min(config.vtHeaderHeight, 400)}
                      onChange={e => setConfig(c => ({ ...c, vtHeaderHeight: Number(e.target.value) }))}
                      className="qd-slider" />
                    <input type="number" min="1" value={config.vtHeaderHeight}
                      onChange={e => setConfig(c => ({ ...c, vtHeaderHeight: Math.max(1, Number(e.target.value) || 1) }))}
                      className="input qd-slider-number" />
                  </div>
                </SRow>
                {config.numColumns > 1 && (
                  <>
                    <SSec>ความกว้างคอลัมน์ช่องรับยา (ลากเส้นแบ่งบนจอได้เช่นกัน)</SSec>
                    {Array.from({ length: config.numColumns - 1 }, (_, i) => {
                      const colKey = String(i + 1)
                      const w = config.vtColWidths[colKey] || 0
                      return (
                        <SRow key={colKey} label={`คอลัมน์ ${i + 1}: ${w ? `${w}px` : 'อัตโนมัติ'}`}>
                          <input type="range" min="150" max="1000" step="10" value={w || 400}
                            onChange={e => setConfig(c => ({ ...c, vtColWidths: { ...c.vtColWidths, [colKey]: Number(e.target.value) } }))}
                            className="qd-slider" />
                        </SRow>
                      )
                    })}
                    <SRow label="คอลัมน์สุดท้าย">
                      <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>เติมพื้นที่ที่เหลือเสมอ ปรับไม่ได้</span>
                    </SRow>
                  </>
                )}
                {columnGroups.some(g => g.length > 1) && (
                  <>
                    <SSec>ความสูงช่องรับยาที่ซ้อนกันในคอลัมน์เดียวกัน (ลากเส้นแบ่งบนจอได้เช่นกัน)</SSec>
                    {columnGroups.flatMap((sps, colIdx) => sps.slice(0, -1).map(sp => {
                      const displayName = config.spDisplayNames[sp.id] || config.spDisplayNames[sp.name] || sp.name
                      const h = config.vtRowHeights[sp.id] || 0
                      return (
                        <SRow key={sp.id} label={`${displayName} (คอลัมน์ ${colIdx + 1}): ${h ? `${h}px` : 'อัตโนมัติ'}`}>
                          <input type="range" min="60" max="600" step="10" value={h || 200}
                            onChange={e => setConfig(c => ({ ...c, vtRowHeights: { ...c.vtRowHeights, [sp.id]: Number(e.target.value) } }))}
                            className="qd-slider" />
                        </SRow>
                      )
                    }))}
                  </>
                )}
                <SSec>เรียกแล้วไม่มา (แยกต่อช่อง — แสดงในกล่องช่องรับยาเอง)</SSec>
                <SRow label="เปิด/ปิดการแสดง" hint='ปุ่ม "🔴 ไม่มา" ที่หัวจอ ควบคุมค่านี้ร่วมกับทุกเลย์เอาต์ (เปิด/ปิดทุกช่องพร้อมกัน)'>
                  <Tog checked={config.showNoShowPanel} onChange={v => setConfig(c => ({ ...c, showNoShowPanel: v }))} />
                </SRow>
                {config.showNoShowPanel && visibleSPs.length > 0 && (
                  <SRow label="เปิด/ปิดเฉพาะบางช่อง" hint="ปิดได้เฉพาะบางช่องบริการที่ไม่จำเป็นต้องใช้กล่องนี้">
                    <div className="qd-sp-noshow-toggle-list">
                      {visibleSPs.map(sp => {
                        const displayName = config.spDisplayNames[sp.id] || config.spDisplayNames[sp.name] || sp.name
                        const enabled = !config.vtNoShowHiddenSps.includes(sp.id) && !config.vtNoShowHiddenSps.includes(sp.name)
                        return (
                          <label key={sp.id} className="qd-sp-noshow-toggle-item">
                            <Tog checked={enabled} onChange={() => setConfig(c => ({
                              ...c,
                              vtNoShowHiddenSps: enabled
                                ? [...c.vtNoShowHiddenSps, sp.id]
                                : c.vtNoShowHiddenSps.filter(x => x !== sp.id && x !== sp.name)
                            }))} />
                            <span>{displayName}</span>
                          </label>
                        )
                      })}
                    </div>
                  </SRow>
                )}
                <SRow label="ข้อความหัวข้อ">
                  <input className="input" value={config.vtNoShowLabel}
                    placeholder="เช่น เรียกแล้วไม่มา"
                    onChange={e => setConfig(c => ({ ...c, vtNoShowLabel: e.target.value }))} />
                </SRow>
                <SRow label="สีพื้นหลัง">
                  <CInput value={config.vtNoShowBg} onChange={v => setConfig(c => ({ ...c, vtNoShowBg: v }))} />
                </SRow>
                <SRow label="สีพื้นหลังหัวข้อ">
                  <CInput value={config.vtNoShowHeaderBg} onChange={v => setConfig(c => ({ ...c, vtNoShowHeaderBg: v }))} />
                </SRow>
                <SRow label="สีตัวอักษรหัวข้อ">
                  <CInput value={config.vtNoShowHeaderColor} onChange={v => setConfig(c => ({ ...c, vtNoShowHeaderColor: v }))} />
                </SRow>
                <SRow label={`ขนาดตัวอักษรหัวข้อ: ${config.vtNoShowHeaderFontSize}px`} hint="ลากแถบ หรือพิมพ์ตัวเลขเองได้ไม่จำกัด">
                  <div className="qd-slider-with-number">
                    <input type="range" min="8" max="120" step="1" value={Math.min(config.vtNoShowHeaderFontSize, 120)}
                      onChange={e => setConfig(c => ({ ...c, vtNoShowHeaderFontSize: Number(e.target.value) }))}
                      className="qd-slider" />
                    <input type="number" min="1" value={config.vtNoShowHeaderFontSize}
                      onChange={e => setConfig(c => ({ ...c, vtNoShowHeaderFontSize: Math.max(1, Number(e.target.value) || 1) }))}
                      className="input qd-slider-number" />
                  </div>
                </SRow>
                <SRow label={`ความสูงหัวข้อ: ${config.vtNoShowHeaderHeight}px`} hint="ลากแถบ หรือพิมพ์ตัวเลขเองได้ไม่จำกัด">
                  <div className="qd-slider-with-number">
                    <input type="range" min="16" max="400" step="2" value={Math.min(config.vtNoShowHeaderHeight, 400)}
                      onChange={e => setConfig(c => ({ ...c, vtNoShowHeaderHeight: Number(e.target.value) }))}
                      className="qd-slider" />
                    <input type="number" min="1" value={config.vtNoShowHeaderHeight}
                      onChange={e => setConfig(c => ({ ...c, vtNoShowHeaderHeight: Math.max(1, Number(e.target.value) || 1) }))}
                      className="input qd-slider-number" />
                  </div>
                </SRow>
                <SRow label="สีตัวเลขคิวไม่มา">
                  <CInput value={config.vtNoShowQueueColor} onChange={v => setConfig(c => ({ ...c, vtNoShowQueueColor: v }))} />
                </SRow>
                <SRow label={`ขนาดตัวอักษรคิวไม่มา: ${config.vtNoShowFontSize}vw`}>
                  <input type="range" min="1" max="10" step="0.5" value={config.vtNoShowFontSize}
                    onChange={e => setConfig(c => ({ ...c, vtNoShowFontSize: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
                <SRow label="สีพื้นหลังคิวแต่ละใบ" hint="พื้นหลังของกรอบคิวแต่ละใบ ให้แยกคิวออกจากกันเป็นสัดส่วน">
                  <CInput value={config.vtNoShowItemBg} onChange={v => setConfig(c => ({ ...c, vtNoShowItemBg: v }))} />
                </SRow>
                <SRow label="สีขอบคิวแต่ละใบ">
                  <CInput value={config.vtNoShowItemBorderColor} onChange={v => setConfig(c => ({ ...c, vtNoShowItemBorderColor: v }))} />
                </SRow>
                <SRow label={`ความหนาขอบคิวแต่ละใบ: ${config.vtNoShowItemBorderWidth}px`} hint="ตั้งเป็น 0 เพื่อไม่แสดงกรอบ">
                  <input type="range" min="0" max="12" step="1" value={config.vtNoShowItemBorderWidth}
                    onChange={e => setConfig(c => ({ ...c, vtNoShowItemBorderWidth: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
                <SRow label={`จำนวนคิวก่อนเลื่อน: ${config.vtNoShowMaxItems} รายการ`} hint={config.vtNoShowAutoScroll ? 'เกินจำนวนนี้จะเริ่มเลื่อนอัตโนมัติ (วนลูป)' : 'ปิดเลื่อนอัตโนมัติ: เกินจำนวนนี้จะตัดรายการเก่าทิ้ง แสดงแค่ล่าสุดตามจำนวนนี้'}>
                  <input type="range" min="1" max="15" step="1" value={config.vtNoShowMaxItems}
                    onChange={e => setConfig(c => ({ ...c, vtNoShowMaxItems: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
                <SRow label="เลื่อนอัตโนมัติเมื่อรายการเกิน" hint="เปิด = แสดงครบทุกรายการแล้ววนเลื่อน | ปิด = ตัดเหลือตามจำนวนด้านบน">
                  <Tog checked={config.vtNoShowAutoScroll} onChange={v => setConfig(c => ({ ...c, vtNoShowAutoScroll: v }))} />
                </SRow>
                {config.vtNoShowAutoScroll && (
                  <SRow label={`ความเร็วเลื่อน: ${config.vtNoShowScrollSpeed} วินาที/รอบ`}>
                    <input type="range" min="5" max="60" step="1" value={config.vtNoShowScrollSpeed}
                      onChange={e => setConfig(c => ({ ...c, vtNoShowScrollSpeed: Number(e.target.value) }))}
                      className="qd-slider" />
                  </SRow>
                )}
                <SRow label={`ความสูงกล่องไม่มา (ค่าเริ่มต้น): ${config.vtNoShowDefaultHeight}px`} hint="ใช้กับทุกช่องที่ยังไม่เคยลากปรับเอง — ลากเส้นแบ่งบนจอ (เหนือกล่องไม่มาในแต่ละช่อง) เพื่อปรับทีละช่องแยกจากค่านี้ได้เช่นกัน">
                  <input type="range" min="40" max="500" step="10" value={config.vtNoShowDefaultHeight}
                    onChange={e => setConfig(c => ({ ...c, vtNoShowDefaultHeight: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
                <SSec>คิวที่รอเรียก</SSec>
                <SRow label="แสดงรายการคิวที่รอเรียก">
                  <Tog checked={config.vtShowWaiting} onChange={v => setConfig(c => ({ ...c, vtShowWaiting: v }))} />
                </SRow>
                {config.vtShowWaiting && <>
                  <SRow label="หัวข้อรายการคิวที่รอเรียก">
                    <input className="input" value={config.vtWaitingLabel}
                      onChange={e => setConfig(c => ({ ...c, vtWaitingLabel: e.target.value }))} />
                  </SRow>
                  <SRow label={`ความกว้าง: ${config.vtWaitingWidth}px`} hint="ลากเส้นแบ่งบนหน้าจอโดยตรงก็ได้เช่นกัน">
                    <input type="range" min="150" max="900" step="10" value={config.vtWaitingWidth}
                      onChange={e => setConfig(c => ({ ...c, vtWaitingWidth: Number(e.target.value) }))}
                      className="qd-slider" />
                  </SRow>
                  <SRow label="สีพื้นหลังรายการคิวที่รอเรียก">
                    <CInput value={config.vtWaitingBg} onChange={v => setConfig(c => ({ ...c, vtWaitingBg: v }))} />
                  </SRow>
                  <SRow label="สีพื้นหลังหัวข้อ">
                    <CInput value={config.vtWaitingHeaderBg} onChange={v => setConfig(c => ({ ...c, vtWaitingHeaderBg: v }))} />
                  </SRow>
                  <SRow label="สีตัวอักษรหัวข้อ">
                    <CInput value={config.vtWaitingHeaderColor} onChange={v => setConfig(c => ({ ...c, vtWaitingHeaderColor: v }))} />
                  </SRow>
                  <SRow label={`ขนาดตัวอักษรหัวข้อ: ${config.vtWaitingHeaderFontSize}px`} hint="ลากแถบ หรือพิมพ์ตัวเลขเองได้ไม่จำกัด">
                    <div className="qd-slider-with-number">
                      <input type="range" min="8" max="120" step="1" value={Math.min(config.vtWaitingHeaderFontSize, 120)}
                        onChange={e => setConfig(c => ({ ...c, vtWaitingHeaderFontSize: Number(e.target.value) }))}
                        className="qd-slider" />
                      <input type="number" min="1" value={config.vtWaitingHeaderFontSize}
                        onChange={e => setConfig(c => ({ ...c, vtWaitingHeaderFontSize: Math.max(1, Number(e.target.value) || 1) }))}
                        className="input qd-slider-number" />
                    </div>
                  </SRow>
                  <SRow label={`ความสูงหัวข้อ: ${config.vtWaitingHeaderHeight}px`} hint="ลากแถบ หรือพิมพ์ตัวเลขเองได้ไม่จำกัด">
                    <div className="qd-slider-with-number">
                      <input type="range" min="16" max="400" step="2" value={Math.min(config.vtWaitingHeaderHeight, 400)}
                        onChange={e => setConfig(c => ({ ...c, vtWaitingHeaderHeight: Number(e.target.value) }))}
                        className="qd-slider" />
                      <input type="number" min="1" value={config.vtWaitingHeaderHeight}
                        onChange={e => setConfig(c => ({ ...c, vtWaitingHeaderHeight: Math.max(1, Number(e.target.value) || 1) }))}
                        className="input qd-slider-number" />
                    </div>
                  </SRow>
                  <SRow label="สีตัวเลขคิวที่รอเรียก">
                    <CInput value={config.vtWaitingQueueColor} onChange={v => setConfig(c => ({ ...c, vtWaitingQueueColor: v }))} />
                  </SRow>
                  <SRow label={`ขนาดตัวอักษรคิวที่รอเรียก: ${config.vtWaitingFontSize}vw`}>
                    <input type="range" min="2" max="14" step="0.5" value={config.vtWaitingFontSize}
                      onChange={e => setConfig(c => ({ ...c, vtWaitingFontSize: Number(e.target.value) }))}
                      className="qd-slider" />
                  </SRow>
                  <SRow label={`ความสูงต่อรายการ: ${config.vtWaitingItemHeight}px`}>
                    <input type="range" min="40" max="160" step="4" value={config.vtWaitingItemHeight}
                      onChange={e => setConfig(c => ({ ...c, vtWaitingItemHeight: Number(e.target.value) }))}
                      className="qd-slider" />
                  </SRow>
                  <SRow label={`จำนวนแสดงสูงสุด: ${config.vtWaitingMaxItems} รายการ${config.vtWaitingAutoScroll ? ' (เกินนี้จะเลื่อนวน)' : ''}`}>
                    <input type="range" min="1" max="30" step="1" value={config.vtWaitingMaxItems}
                      onChange={e => setConfig(c => ({ ...c, vtWaitingMaxItems: Number(e.target.value) }))}
                      className="qd-slider" />
                  </SRow>
                  <SRow label="เลื่อนอัตโนมัติเมื่อรายการเกิน">
                    <Tog checked={config.vtWaitingAutoScroll} onChange={v => setConfig(c => ({ ...c, vtWaitingAutoScroll: v }))} />
                  </SRow>
                  {config.vtWaitingAutoScroll && (
                    <SRow label={`ความเร็วเลื่อน: ${config.vtWaitingScrollSpeed} วินาที/รายการ`} hint="คือเวลาที่แต่ละรายการเลื่อนผ่านจอ — ค่าเดียวกันนี้จะช้าเท่าเดิมเสมอ ไม่ว่ารายการจะมีกี่ร้อยรายการก็ตาม ลากแถบ หรือพิมพ์ตัวเลขเองได้ไม่จำกัด">
                      <div className="qd-slider-with-number">
                        <input type="range" min="0.5" max="30" step="0.5" value={Math.min(config.vtWaitingScrollSpeed, 30)}
                          onChange={e => setConfig(c => ({ ...c, vtWaitingScrollSpeed: Number(e.target.value) }))}
                          className="qd-slider" />
                        <input type="number" min="0.5" step="0.5" value={config.vtWaitingScrollSpeed}
                          onChange={e => setConfig(c => ({ ...c, vtWaitingScrollSpeed: Math.max(0.5, Number(e.target.value) || 0.5) }))}
                          className="input qd-slider-number" />
                      </div>
                    </SRow>
                  )}
                  <SRow label="ประเภทคิว (ดึงรายการคิวที่รอเรียกตามโหมดนี้)">
                    <div className="qd-radio-group">
                      {([
                        ['slot', 'คิวซักประวัติ'],
                        ['slot_cur', 'คิวห้องตรวจ'],
                        ['opd', 'QN ทั่วไป'],
                        ['cur_dep', 'QN ห้องตรวจ'],
                      ] as const).map(([val, label]) => (
                        <label key={val} className="qd-radio-label">
                          <input type="radio" name="qd-vt-mode" value={val}
                            checked={config.upcomingQueueMode === val}
                            onChange={() => setConfig(c => ({ ...c, upcomingQueueMode: val }))} />
                          {label}
                        </label>
                      ))}
                    </div>
                  </SRow>
                  <SRow label="ห้องตรวจที่จะดึงคิวที่รอเรียก">
                    <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>
                      {config.filterDepts.length === 0 ? 'ทุกห้องตรวจ' : `${config.filterDepts.length} ห้องตรวจ (ตามรายการ "กรองแผนกที่แสดง" ด้านล่าง)`}
                    </span>
                  </SRow>
                </>}
              </>}
              {config.layout === 'callboard' && <>
                <SRow label="แสดงส่วนที่ 1 (คิวที่กำลังเรียก)">
                  <Tog checked={config.showCbLeft} onChange={v => setConfig(c => ({ ...c, showCbLeft: v }))} />
                </SRow>
                {config.showCbLeft && <>
                <SRow label="หัวคอลัมน์ ส่วนที่ 1">
                  <input className="input" value={config.cbHeader1}
                    placeholder="เช่น คิวที่กำลังเรียก"
                    onChange={e => setConfig(c => ({ ...c, cbHeader1: e.target.value }))} />
                </SRow>
                <SRow label="สีพื้นหลัง ส่วนที่ 1 (คิวปัจจุบัน)">
                  <CInput value={config.cbBg1} onChange={v => setConfig(c => ({ ...c, cbBg1: v }))} />
                </SRow>
                <SRow label={`ขนาดตัวอักษร ส่วนที่ 1 (คิวปัจจุบัน): ${config.cbFontSize1}vw`}>
                  <input type="range" min="4" max="22" step="0.5" value={config.cbFontSize1}
                    onChange={e => setConfig(c => ({ ...c, cbFontSize1: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
                <SRow label={`ความกว้าง ส่วนที่ 1: ${config.cbLeftSize}%`} hint="ปรับให้เล็กลงเมื่อส่วนที่ 2 มีหลายคอลัมน์ จะได้มีที่ว่างพอ">
                  <input type="range" min="20" max="80" step="1" value={config.cbLeftSize}
                    onChange={e => setConfig(c => ({ ...c, cbLeftSize: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
                <SRow label={`ขนาดตัวอักษรป้าย "ช่อง X" ส่วนที่ 1: ${config.cbSpLabelFontSize}vw`}>
                  <input type="range" min="0.5" max="6" step="0.1" value={config.cbSpLabelFontSize}
                    onChange={e => setConfig(c => ({ ...c, cbSpLabelFontSize: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
                </>}
                <SRow label={`ขนาดตัวอักษรหัวคอลัมน์: ${config.cbHeaderFontSize}px`} hint="ใช้ร่วมกันทั้งหัวส่วนที่ 1 และหัวส่วนที่ 2 ให้อยู่ระดับเดียวกัน">
                  <input type="range" min="8" max="32" step="1" value={config.cbHeaderFontSize}
                    onChange={e => setConfig(c => ({ ...c, cbHeaderFontSize: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
                <SRow label={`ความสูงหัวคอลัมน์: ${config.cbHeaderHeight}px`}>
                  <input type="range" min="24" max="120" step="2" value={config.cbHeaderHeight}
                    onChange={e => setConfig(c => ({ ...c, cbHeaderHeight: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
                <SRow label="สีพื้นหลัง ส่วนที่ 2 (ช่องบริการ)">
                  <CInput value={config.cbBg2} onChange={v => setConfig(c => ({ ...c, cbBg2: v }))} />
                </SRow>
                {config.splitVisitType && <>
                  <SRow label="สีพื้นหลัง ส่วนที่ 2 - ฝั่งคิวนัด">
                    <CInput value={config.cbBg2Appt || config.cbBg2} onChange={v => setConfig(c => ({ ...c, cbBg2Appt: v }))} />
                  </SRow>
                  <SRow label="สีพื้นหลัง ส่วนที่ 2 - ฝั่งคิวไม่นัด">
                    <CInput value={config.cbBg2Walkin || config.cbBg2} onChange={v => setConfig(c => ({ ...c, cbBg2Walkin: v }))} />
                  </SRow>
                </>}
                <SRow label={`ขนาดตัวอักษร ส่วนที่ 2 (ช่องบริการ): ${config.cbFontSize2}vw`}>
                  <input type="range" min="2" max="12" step="0.5" value={config.cbFontSize2}
                    onChange={e => setConfig(c => ({ ...c, cbFontSize2: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
                <SRow label={`ขนาดตัวอักษร กล่อง "ช่อง" ส่วนที่ 2: ${config.cbSpFontSize2}vw`} hint="แยกจากขนาดตัวอักษรช่องเรียกของจอตาราง">
                  <input type="range" min="0.5" max="8" step="0.1" value={config.cbSpFontSize2}
                    onChange={e => setConfig(c => ({ ...c, cbSpFontSize2: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
                <SRow label="แสดงคิวที่รอถัดไป">
                  <Tog checked={config.showUpcoming} onChange={v => setConfig(c => ({ ...c, showUpcoming: v }))} />
                </SRow>
                {config.showUpcoming && (<>
                  <SRow label="ประเภทคิว (ดึงคิวถัดไปตามโหมดนี้)">
                    <div className="qd-radio-group">
                      {([
                        ['slot', 'คิวซักประวัติ'],
                        ['slot_cur', 'คิวห้องตรวจ'],
                        ['opd', 'QN ทั่วไป'],
                        ['cur_dep', 'QN ห้องตรวจ'],
                      ] as const).map(([val, label]) => (
                        <label key={val} className="qd-radio-label">
                          <input type="radio" name="qd-upcoming-mode" value={val}
                            checked={config.upcomingQueueMode === val}
                            onChange={() => setConfig(c => ({ ...c, upcomingQueueMode: val }))} />
                          {label}
                        </label>
                      ))}
                    </div>
                  </SRow>
                  <SRow label={`จำนวนคิวที่แสดง: ${config.upcomingCount} คิว`}>
                    <input type="range" min="1" max="15" step="1" value={config.upcomingCount}
                      onChange={e => setConfig(c => ({ ...c, upcomingCount: Number(e.target.value) }))}
                      className="qd-slider" />
                  </SRow>
                  <SRow label="ห้องตรวจที่จะดึงคิวถัดไป">
                    <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>
                      {config.filterDepts.length === 0 ? 'ทุกห้องตรวจ' : `${config.filterDepts.length} ห้องตรวจ (ตามรายการ "กรองแผนกที่แสดง" ด้านล่าง)`}
                    </span>
                  </SRow>
                </>)}
              </>}

              {/* ── ทั่วไป ── */}
              <SSec>ข้อมูลจุดบริการ (แสดงบนจอนี้)</SSec>
              <SRow label="ชื่อระบบ">
                <input className="input" value={config.title}
                  onChange={e => setConfig(c => ({ ...c, title: e.target.value }))} />
              </SRow>
              <SRow label="ชื่อจุดบริการ / ห้อง">
                <input className="input" value={config.displayStation}
                  placeholder="เช่น ซักประวัติ ทั่วไป, อายุรกรรม"
                  onChange={e => setConfig(c => ({ ...c, displayStation: e.target.value }))} />
              </SRow>
              <SRow label="กรองแผนกที่แสดง">
                <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>
                  {config.filterDepts.length === 0 ? 'ทุกแผนก' : `${config.filterDepts.length} แผนก`}
                </span>
              </SRow>
              {availDepts.length > 0 ? (
                <div className="qd-dept-checks">
                  {availDepts.map(d => (
                    <label key={d} className="qd-dept-check-item">
                      <input type="checkbox"
                        checked={config.filterDepts.includes(d)}
                        onChange={() => toggleFilterDept(d)} />
                      <span>{d}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', padding: '4px 0' }}>
                  (โหลดรายการแผนกจากฐานข้อมูล...)
                </div>
              )}

              {/* ── Header ── */}
              <SSec>ส่วนหัว (Header)</SSec>
              <SRow label="สีพื้นหลัง Header">
                <CInput value={config.headerBg} onChange={v => setConfig(c => ({ ...c, headerBg: v }))} />
              </SRow>
              <SRow label="สีข้อความ Header">
                <CInput value={config.headerTextColor} onChange={v => setConfig(c => ({ ...c, headerTextColor: v }))} />
              </SRow>
              <SRow label="สีนาฬิกา">
                <CInput value={config.clockColor} onChange={v => setConfig(c => ({ ...c, clockColor: v }))} />
              </SRow>
              <SRow label="แสดงนาฬิกา">
                <Tog checked={config.showClock} onChange={v => setConfig(c => ({ ...c, showClock: v }))} />
              </SRow>
              <SRow label="เสียงแจ้งเตือน">
                <Tog checked={config.soundEnabled} onChange={v => setConfig(c => ({ ...c, soundEnabled: v }))} />
              </SRow>
              {URL_DISPLAY_ID ? (
                <SRow label="ชื่อจอ" hint='แก้ที่นี่จะอัปเดตชื่อใน "จัดการหน้าจอแสดงคิว" ด้วย — บันทึกเมื่อออกจากช่อง'>
                  <input type="text" value={config.displayConfigName}
                    onChange={e => setConfig(c => ({ ...c, displayConfigName: e.target.value }))}
                    onBlur={e => renameDisplay(e.target.value)}
                    className="input" />
                </SRow>
              ) : (
                <SRow label="ชื่อระบบ (ชื่อนี้ใช้เมื่อยังไม่ได้เลือกจอเฉพาะ)">
                  <input type="text" value={config.title}
                    onChange={e => setConfig(c => ({ ...c, title: e.target.value }))}
                    className="input" />
                </SRow>
              )}
              <SRow label={`ขนาดตัวอักษรชื่อจอ: ${config.titleFontSize}px`} hint="ลากแถบ หรือพิมพ์ตัวเลขเองได้ไม่จำกัด">
                <div className="qd-slider-with-number">
                  <input type="range" min="10" max="60" step="1" value={Math.min(config.titleFontSize, 60)}
                    onChange={e => setConfig(c => ({ ...c, titleFontSize: Number(e.target.value) }))}
                    className="qd-slider" />
                  <input type="number" min="1" value={config.titleFontSize}
                    onChange={e => setConfig(c => ({ ...c, titleFontSize: Math.max(1, Number(e.target.value) || 1) }))}
                    className="input qd-slider-number" />
                </div>
              </SRow>
              <SRow label="สีตัวอักษรชื่อจอ">
                <CInput value={config.titleColor} onChange={v => setConfig(c => ({ ...c, titleColor: v }))} />
              </SRow>

              {/* ── ตาราง ── */}
              <SSec>ตาราง (หัวคอลัมน์และสี)</SSec>
              <SRow label="หัวคอลัมน์ช่องเรียก">
                <input className="input" value={config.colSpHeader}
                  onChange={e => setConfig(c => ({ ...c, colSpHeader: e.target.value }))} />
              </SRow>
              <SRow label="หัวคอลัมน์แสดงคิว">
                <input className="input" value={config.colQueueHeader}
                  onChange={e => setConfig(c => ({ ...c, colQueueHeader: e.target.value }))} />
              </SRow>
              <SRow label="สีพื้นหัวตาราง (คิว)">
                <CInput value={config.tableHeaderBg} onChange={v => setConfig(c => ({ ...c, tableHeaderBg: v }))} />
              </SRow>
              <SRow label="สีข้อความหัวตาราง">
                <CInput value={config.tableHeaderColor} onChange={v => setConfig(c => ({ ...c, tableHeaderColor: v }))} />
              </SRow>
              <SRow label="สีพื้นหัวคอลัมน์ช่องบริการ">
                <CInput value={config.spHeaderBg} onChange={v => setConfig(c => ({ ...c, spHeaderBg: v }))} />
              </SRow>
              <SRow label="สีตัวอักษรหัวคอลัมน์ช่องบริการ">
                <CInput value={config.spHeaderColor} onChange={v => setConfig(c => ({ ...c, spHeaderColor: v }))} />
              </SRow>
              <SRow label="สีพื้นคอลัมน์ช่องเรียก (แถวข้อมูล)">
                <CInput value={config.spColumnBg} onChange={v => setConfig(c => ({ ...c, spColumnBg: v }))} />
              </SRow>
              <SRow label="สีตัวอักษรช่องเรียก (แถวข้อมูล)">
                <CInput value={config.spColumnColor} onChange={v => setConfig(c => ({ ...c, spColumnColor: v }))} />
              </SRow>
              <SRow label="สีพื้นช่องแสดงคิว">
                <CInput value={config.queueBg} onChange={v => setConfig(c => ({ ...c, queueBg: v }))} />
              </SRow>
              {config.splitVisitType && <>
                <SRow label="สีพื้นช่องแสดงคิว - ฝั่งคิวนัด">
                  <CInput value={config.queueBgAppt || config.queueBg} onChange={v => setConfig(c => ({ ...c, queueBgAppt: v }))} />
                </SRow>
                <SRow label="สีพื้นช่องแสดงคิว - ฝั่งคิวไม่นัด">
                  <CInput value={config.queueBgWalkin || config.queueBg} onChange={v => setConfig(c => ({ ...c, queueBgWalkin: v }))} />
                </SRow>
              </>}
              <SRow label="สีตัวเลขคิว">
                <CInput value={config.queueColor} onChange={v => setConfig(c => ({ ...c, queueColor: v }))} />
              </SRow>
              <SSec>เส้นขอบตาราง</SSec>
              <SRow label="สีเส้นขอบ">
                <CInput value={config.borderColor} onChange={v => setConfig(c => ({ ...c, borderColor: v }))} />
              </SRow>
              <SRow label={`ความหนาเส้นขอบ: ${config.borderWidth}px`}>
                <input type="range" min="0" max="10" step="1" value={config.borderWidth}
                  onChange={e => setConfig(c => ({ ...c, borderWidth: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>

              <SSec>คอลัมน์ช่องบริการ</SSec>
              <SRow label="แสดงคอลัมน์ช่องบริการ">
                <Tog checked={config.spColumnVisible !== false} onChange={v => setConfig(c => ({ ...c, spColumnVisible: v }))} />
              </SRow>
              <SRow label={`ความกว้างคอลัมน์: ${config.spColumnWidth}px`}>
                <input type="range" min="60" max="500" step="5" value={config.spColumnWidth}
                  onChange={e => setConfig(c => ({ ...c, spColumnWidth: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>
              <SRow label={`ขนาดตัวอักษร ช่องเรียก: ${config.spFontSize}vw`}>
                <input type="range" min="1" max="20" step="0.5" value={config.spFontSize}
                  onChange={e => setConfig(c => ({ ...c, spFontSize: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>
              <SRow label={`ขนาดตัวอักษร ช่องแสดงคิว: ${config.fontSize}vw`}>
                <input type="range" min="1" max="20" step="0.5" value={config.fontSize}
                  onChange={e => setConfig(c => ({ ...c, fontSize: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>

              {/* ── Multi-column layout ── */}
              <SSec>การจัดเรียงคอลัมน์</SSec>
              <SRow label="จำนวนคอลัมน์">
                <div style={{ display: 'flex', gap: 6 }}>
                  {[1, 2, 3, 4].map(n => (
                    <button key={n}
                      className={`qd-col-count-btn${config.numColumns === n ? ' active' : ''}`}
                      onClick={() => setConfig(c => ({ ...c, numColumns: n }))}>
                      {n}
                    </button>
                  ))}
                </div>
              </SRow>

              {/* ── ช่องบริการ ── */}
              {/* ใช้ baseSPs (ทุกช่อง ไม่กรอง hiddenSPs) ไม่งั้นช่องที่ปิดไว้จะหายจากลิสต์นี้ไปด้วย เปิดกลับไม่ได้ */}
              <SSec>ช่องบริการ (เปิด/ปิด + ชื่อที่แสดง{config.numColumns > 1 ? ' + คอลัมน์ (ฟ้า) + แถว (เขียว)' : ''})</SSec>
              {baseSPs.length === 0 ? (
                <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', padding: '4px 0' }}>ยังไม่มีช่องบริการ</div>
              ) : (
                baseSPs.map(sp => {
                  const isVisible = !config.hiddenSPs.includes(sp.id) && !config.hiddenSPs.includes(sp.name)
                  const displayName = config.spDisplayNames[sp.id] || ''
                  // clamp ให้ตรงกับค่าที่ใช้จริงตอนจัดกลุ่มคอลัมน์ (columnGroups) เสมอ — ถ้าเคยตั้งไว้ตอนมีคอลัมน์
                  // เยอะกว่านี้ แล้วลดจำนวนคอลัมน์ลงภายหลัง ค่าที่ค้างอยู่ (เช่น 3) จะเกินช่วงตัวเลือกปัจจุบัน
                  // (มีแค่ 1-2) ทำให้ <select> โชว์ตัวเลือกแรกแบบหลอกตา ทั้งที่จริงเอาไปจัดกลุ่มที่คอลัมน์สุดท้าย
                  const colValRaw = config.spColumns[sp.id] ?? config.spColumns[sp.name] ?? 1
                  const colVal = Math.min(Math.max(colValRaw, 1), config.numColumns)
                  const rowVal = config.spRows[sp.id] ?? config.spRows[sp.name] ?? 1
                  return (
                    <div key={sp.id} className="qd-sp-row">
                      <Tog checked={isVisible} onChange={() => toggleSPVisibility(sp)} />
                      <span className="qd-sp-sys-name">{sp.name}</span>
                      <input
                        className="input qd-sp-name-input"
                        placeholder={`ชื่อบนจอ (ค่าเริ่ม: ${sp.name})`}
                        value={displayName}
                        onChange={e => setSpDisplayName(sp, e.target.value)}
                      />
                      {config.numColumns > 1 && (
                        <>
                          <select
                            className="input qd-sp-col-select"
                            value={colVal}
                            title="คอลัมน์"
                            onChange={e => setConfig(c => ({ ...c, spColumns: { ...c.spColumns, [sp.id]: Number(e.target.value) } }))}
                          >
                            {Array.from({ length: config.numColumns }, (_, i) => (
                              <option key={i + 1} value={i + 1}>คอล {i + 1}</option>
                            ))}
                          </select>
                          <input
                            type="number"
                            className="input qd-sp-row-input"
                            min={1}
                            max={99}
                            value={rowVal}
                            title="ลำดับแถว"
                            onChange={e => setConfig(c => ({ ...c, spRows: { ...c.spRows, [sp.id]: Math.max(1, Number(e.target.value) || 1) } }))}
                          />
                        </>
                      )}
                    </div>
                  )
                })
              )}

              {/* ── ข้อความ/สีแยกตามคอลัมน์ ── */}
              {config.numColumns > 1 && (
                <>
                  <SSec>ข้อความ/สีแยกตามคอลัมน์ (ไม่ตั้งค่า = ใช้ค่าเริ่มต้นด้านบน)</SSec>
                  {Array.from({ length: config.numColumns }, (_, i) => {
                    const colKey = String(i + 1)
                    const blankCC = { spBg: '', spColor: '', queueBg: '', queueBgAppt: '', queueBgWalkin: '' }
                    const cc = config.columnColors[colKey] || blankCC
                    const setCC = (patch: Partial<typeof blankCC>) =>
                      setConfig(c => {
                        const existing = c.columnColors[colKey] || blankCC
                        return { ...c, columnColors: { ...c.columnColors, [colKey]: { ...existing, ...patch } } }
                      })
                    return (
                      <div key={colKey} className="qd-colcolor-group">
                        <div className="qd-colcolor-label">คอลัมน์ {colKey}</div>
                        <SRow label="หัวข้อ ช่องบริการ">
                          <input className="input" value={config.columnHeaderText[colKey] || ''}
                            placeholder={config.colSpHeader}
                            onChange={e => setConfig(c => ({ ...c, columnHeaderText: { ...c.columnHeaderText, [colKey]: e.target.value } }))} />
                        </SRow>
                        <SRow label="หัวข้อ แสดงคิว">
                          <input className="input" value={config.columnQueueHeaderText[colKey] || ''}
                            placeholder={config.colQueueHeader}
                            onChange={e => setConfig(c => ({ ...c, columnQueueHeaderText: { ...c.columnQueueHeaderText, [colKey]: e.target.value } }))} />
                        </SRow>
                        <SRow label="สีพื้นช่องบริการ">
                          <CInput value={cc.spBg || config.spColumnBg} onChange={v => setCC({ spBg: v })} />
                        </SRow>
                        <SRow label="สีตัวอักษรช่องบริการ">
                          <CInput value={cc.spColor || config.spColumnColor} onChange={v => setCC({ spColor: v })} />
                        </SRow>
                        <SRow label="สีพื้นกล่องแสดงคิว">
                          <CInput value={cc.queueBg || (config.layout === 'callboard' ? config.cbBg2 : config.queueBg)} onChange={v => setCC({ queueBg: v })} />
                        </SRow>
                        {config.splitVisitType && <>
                          <SRow label="สีพื้นกล่องแสดงคิว - ฝั่งคิวนัด" hint="ไม่ตั้งค่า = ใช้สีพื้นกล่องแสดงคิวด้านบนของคอลัมน์นี้">
                            <CInput
                              value={cc.queueBgAppt || cc.queueBg || (config.layout === 'callboard' ? (config.cbBg2Appt || config.cbBg2) : (config.queueBgAppt || config.queueBg))}
                              onChange={v => setCC({ queueBgAppt: v })} />
                          </SRow>
                          <SRow label="สีพื้นกล่องแสดงคิว - ฝั่งคิวไม่นัด" hint="ไม่ตั้งค่า = ใช้สีพื้นกล่องแสดงคิวด้านบนของคอลัมน์นี้">
                            <CInput
                              value={cc.queueBgWalkin || cc.queueBg || (config.layout === 'callboard' ? (config.cbBg2Walkin || config.cbBg2) : (config.queueBgWalkin || config.queueBg))}
                              onChange={v => setCC({ queueBgWalkin: v })} />
                          </SRow>
                        </>}
                      </div>
                    )
                  })}
                </>
              )}

              {/* ── แผงขวา (ตาราง/บอร์ดเรียกคิวเท่านั้น — จอแนวตั้งใช้หัวข้อ "เรียกแล้วไม่มา (แยกต่อช่อง)"
                   ด้านบนแทน ไม่ใช้พาเนลรวมนี้ ซ่อนไว้กันสับสนว่าปรับแล้วทำไมไม่เห็นผล) ── */}
              {config.layout !== 'vertical' && <>
              <SSec>แผงเรียกแล้วไม่มา (ด้านขวา)</SSec>
              <SRow label="เปิด/ปิดการแสดง" hint='ปุ่ม "🔴 ไม่มา" ที่หัวจอ ควบคุมค่านี้เช่นกัน'>
                <Tog checked={config.showNoShowPanel} onChange={v => setConfig(c => ({ ...c, showNoShowPanel: v }))} />
              </SRow>
              {config.showNoShowPanel && <>
              <SRow label="ป้ายกำกับ">
                <input className="input" value={config.rightPanelLabel}
                  onChange={e => setConfig(c => ({ ...c, rightPanelLabel: e.target.value }))} />
              </SRow>
              <SRow label={`ความกว้างแผง: ${config.rightPanelWidth}px`}>
                <input type="range" min="120" max="600" step="10" value={config.rightPanelWidth}
                  onChange={e => setConfig(c => ({ ...c, rightPanelWidth: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>
              <SRow label={`ขนาดตัวเลขหลัก: ${config.rightPanelFontSize}vw`}>
                <input type="range" min="2" max="20" step="0.5" value={config.rightPanelFontSize}
                  onChange={e => setConfig(c => ({ ...c, rightPanelFontSize: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>
              <SRow label={`จำนวนแสดงสูงสุด: ${config.rightPanelMaxItems} รายการ${config.rightPanelAutoScroll ? ' (เกินนี้จะเลื่อนวน)' : ''}`}>
                <input type="range" min="1" max="20" step="1" value={config.rightPanelMaxItems}
                  onChange={e => setConfig(c => ({ ...c, rightPanelMaxItems: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>
              <SRow label="เลื่อนวนอัตโนมัติเมื่อรายการล้นจอ">
                <Tog checked={config.rightPanelAutoScroll} onChange={v => setConfig(c => ({ ...c, rightPanelAutoScroll: v }))} />
              </SRow>
              {config.rightPanelAutoScroll && (
                <SRow label={`ความเร็วเลื่อน: ${config.rightPanelScrollSpeed}s/รอบ`}>
                  <input type="range" min="5" max="120" step="5" value={config.rightPanelScrollSpeed}
                    onChange={e => setConfig(c => ({ ...c, rightPanelScrollSpeed: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
              )}
              <SRow label={`ความสูงต่อรายการ: ${config.noShowItemHeight}px`}>
                <input type="range" min="40" max="200" step="4" value={config.noShowItemHeight}
                  onChange={e => setConfig(c => ({ ...c, noShowItemHeight: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>
              <SRow label="สีพื้นหลัง">
                <CInput value={config.rightPanelBg} onChange={v => setConfig(c => ({ ...c, rightPanelBg: v }))} />
              </SRow>
              <SRow label="สีพื้นหัว">
                <CInput value={config.rightPanelHeaderBg} onChange={v => setConfig(c => ({ ...c, rightPanelHeaderBg: v }))} />
              </SRow>
              <SRow label="สีข้อความหัว">
                <CInput value={config.rightPanelHeaderColor} onChange={v => setConfig(c => ({ ...c, rightPanelHeaderColor: v }))} />
              </SRow>
              <SRow label={`ขนาดตัวอักษรหัว: ${config.rightPanelHeaderFontSize}px`}>
                <input type="range" min="10" max="48" step="1" value={config.rightPanelHeaderFontSize}
                  onChange={e => setConfig(c => ({ ...c, rightPanelHeaderFontSize: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>
              <SRow label="สีตัวเลขคิว">
                <CInput value={config.rightPanelQueueColor} onChange={v => setConfig(c => ({ ...c, rightPanelQueueColor: v }))} />
              </SRow>
              <SRow label="ข้อความเมื่อไม่มีรายการ">
                <input className="input" value={config.rightPanelEmptyText}
                  onChange={e => setConfig(c => ({ ...c, rightPanelEmptyText: e.target.value }))} />
              </SRow>
              <SRow label={`ขนาดตัวอักษร (ไม่มีรายการ): ${config.rightPanelEmptyFontSize}px`}>
                <input type="range" min="10" max="48" step="1" value={config.rightPanelEmptyFontSize}
                  onChange={e => setConfig(c => ({ ...c, rightPanelEmptyFontSize: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>
              <SRow label="สีตัวอักษร (ไม่มีรายการ)">
                <CInput value={config.rightPanelEmptyColor} onChange={v => setConfig(c => ({ ...c, rightPanelEmptyColor: v }))} />
              </SRow>
              </>}

              {/* ── แผงรอผล Lab/X-ray (ด้านขวา) — แบ่งพื้นที่ครึ่งหนึ่งกับแผงเรียกแล้วไม่มาข้างบน
                   เมื่อเปิดทั้งคู่พร้อมกัน (ดูปุ่มลัด "🧪 Lab/Xray" ที่หัวจอด้วย) ── */}
              <SSec>แผงรอผล Lab/X-ray (ด้านขวา)</SSec>
              <SRow label="เปิด/ปิดการแสดง" hint='ปุ่ม "🧪 Lab/Xray" ที่หัวจอ ควบคุมค่านี้เช่นกัน'>
                <Tog checked={config.showLabXrayPanel} onChange={v => setConfig(c => ({ ...c, showLabXrayPanel: v }))} />
              </SRow>
              {config.showLabXrayPanel && <>
              <SRow label="ป้ายกำกับ">
                <input className="input" value={config.labXrayPanelLabel}
                  onChange={e => setConfig(c => ({ ...c, labXrayPanelLabel: e.target.value }))} />
              </SRow>
              <SRow label={`ขนาดตัวเลขหลัก: ${config.labXrayPanelFontSize}vw`}>
                <input type="range" min="2" max="20" step="0.5" value={config.labXrayPanelFontSize}
                  onChange={e => setConfig(c => ({ ...c, labXrayPanelFontSize: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>
              <SRow label={`จำนวนแสดงสูงสุด: ${config.labXrayPanelMaxItems} รายการ${config.labXrayPanelAutoScroll ? ' (เกินนี้จะเลื่อนวน)' : ''}`}>
                <input type="range" min="1" max="20" step="1" value={config.labXrayPanelMaxItems}
                  onChange={e => setConfig(c => ({ ...c, labXrayPanelMaxItems: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>
              <SRow label="เลื่อนวนอัตโนมัติเมื่อรายการล้นจอ">
                <Tog checked={config.labXrayPanelAutoScroll} onChange={v => setConfig(c => ({ ...c, labXrayPanelAutoScroll: v }))} />
              </SRow>
              {config.labXrayPanelAutoScroll && (
                <SRow label={`ความเร็วเลื่อน: ${config.labXrayPanelScrollSpeed} วินาที/รายการ`} hint="คือเวลาที่แต่ละรายการเลื่อนผ่านจอ — ค่าเดียวกันนี้จะช้าเท่าเดิมเสมอ ไม่ว่ารายการจะมีกี่รายการก็ตาม">
                  <input type="range" min="0.5" max="30" step="0.5" value={Math.min(config.labXrayPanelScrollSpeed, 30)}
                    onChange={e => setConfig(c => ({ ...c, labXrayPanelScrollSpeed: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
              )}
              <SRow label={`ความสูงต่อรายการ: ${config.labXrayItemHeight}px`}>
                <input type="range" min="40" max="200" step="4" value={config.labXrayItemHeight}
                  onChange={e => setConfig(c => ({ ...c, labXrayItemHeight: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>
              <SRow label="สีพื้นหลัง">
                <CInput value={config.labXrayPanelBg} onChange={v => setConfig(c => ({ ...c, labXrayPanelBg: v }))} />
              </SRow>
              <SRow label="สีพื้นหัว">
                <CInput value={config.labXrayPanelHeaderBg} onChange={v => setConfig(c => ({ ...c, labXrayPanelHeaderBg: v }))} />
              </SRow>
              <SRow label="สีข้อความหัว">
                <CInput value={config.labXrayPanelHeaderColor} onChange={v => setConfig(c => ({ ...c, labXrayPanelHeaderColor: v }))} />
              </SRow>
              <SRow label={`ขนาดตัวอักษรหัว: ${config.labXrayPanelHeaderFontSize}px`}>
                <input type="range" min="10" max="48" step="1" value={config.labXrayPanelHeaderFontSize}
                  onChange={e => setConfig(c => ({ ...c, labXrayPanelHeaderFontSize: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>
              <SRow label="สีตัวเลขคิว">
                <CInput value={config.labXrayPanelQueueColor} onChange={v => setConfig(c => ({ ...c, labXrayPanelQueueColor: v }))} />
              </SRow>
              <SRow label="ข้อความเมื่อไม่มีรายการ">
                <input className="input" value={config.labXrayPanelEmptyText}
                  onChange={e => setConfig(c => ({ ...c, labXrayPanelEmptyText: e.target.value }))} />
              </SRow>
              <SRow label={`ขนาดตัวอักษร (ไม่มีรายการ): ${config.labXrayPanelEmptyFontSize}px`}>
                <input type="range" min="10" max="48" step="1" value={config.labXrayPanelEmptyFontSize}
                  onChange={e => setConfig(c => ({ ...c, labXrayPanelEmptyFontSize: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>
              <SRow label="สีตัวอักษร (ไม่มีรายการ)">
                <CInput value={config.labXrayPanelEmptyColor} onChange={v => setConfig(c => ({ ...c, labXrayPanelEmptyColor: v }))} />
              </SRow>
              </>}
              </>}

              {/* ── ฟ้อนต์/แอนิเมชัน ── */}
              <SSec>ฟ้อนต์และแอนิเมชัน</SSec>
              <SRow label="ฟ้อนต์">
                <select className="input" value={config.font}
                  onChange={e => setConfig(c => ({ ...c, font: e.target.value }))}>
                  {(systemFonts.length > 0
                    ? systemFonts
                    : ['Sarabun', 'Prompt', 'Kanit', 'Tahoma', 'Arial', 'Angsana New', 'CordiaNew', 'TH SarabunPSK']
                  ).map(f => <option key={f} value={f}>{f}</option>)}
                </select>
              </SRow>
              <SRow label={`ขนาดตัวเลขคิว: ${config.fontSize}vw`}>
                <input type="range" min="2" max="20" step="0.5" value={config.fontSize}
                  onChange={e => setConfig(c => ({ ...c, fontSize: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>
              <SRow label="แอนิเมชัน">
                <div className="qd-radio-group">
                  {(['fade', 'slide', 'scale', 'bounce'] as const).map(a => (
                    <label key={a} className="qd-radio-label">
                      <input type="radio" name="qd-anim" value={a}
                        checked={config.animationType === a}
                        onChange={() => setConfig(c => ({ ...c, animationType: a }))} />
                      {a}
                    </label>
                  ))}
                </div>
              </SRow>

              {/* ── กระพริบขณะเรียกคิว ── */}
              <SSec>กระพริบขณะเรียกคิว</SSec>
              <SRow label="เปิดใช้กระพริบ">
                <Tog checked={config.blinkEnabled} onChange={v => setConfig(c => ({ ...c, blinkEnabled: v }))} />
              </SRow>
              {config.blinkEnabled && <>
                <SRow label="สีกระพริบ">
                  <CInput value={config.blinkColor} onChange={v => setConfig(c => ({ ...c, blinkColor: v }))} />
                </SRow>
                <SRow label="กระพริบที่">
                  <div style={{ display: 'flex', gap: 8 }}>
                    {([['bg', 'พื้นหลัง'], ['text', 'ตัวอักษร']] as const).map(([v, label]) => (
                      <button key={v} type="button"
                        onClick={() => setConfig(c => ({ ...c, blinkTarget: v }))}
                        className={config.blinkTarget === v ? 'qd-seg-on' : 'qd-seg'}
                        style={{ padding: '6px 14px', borderRadius: 8, cursor: 'pointer', fontWeight: 600,
                          border: '1.5px solid #90caf9', background: config.blinkTarget === v ? '#1565c0' : '#fff',
                          color: config.blinkTarget === v ? '#fff' : '#1565c0' }}>
                        {label}
                      </button>
                    ))}
                  </div>
                </SRow>
                <SRow label={`จำนวนครั้ง: ${config.blinkCount} ครั้ง`}>
                  <input type="range" min="1" max="20" step="1" value={config.blinkCount}
                    onChange={e => setConfig(c => ({ ...c, blinkCount: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
                <SRow label={`ความเร็ว: ${config.blinkSpeed} ms`} hint="ค่าน้อย = เร็ว">
                  <input type="range" min="100" max="1000" step="50" value={config.blinkSpeed}
                    onChange={e => setConfig(c => ({ ...c, blinkSpeed: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
                <div style={{ padding: '4px 0 4px 8px' }}>
                  <button
                    className="qd-tts-play-btn"
                    style={{ fontSize: 12, padding: '5px 14px' }}
                    onClick={() => {
                      const sp = visibleSPs[0]?.name || visibleSPs[0]?.id
                      if (!sp) return
                      clearTimeout(blinkTimers.current[sp])
                      setBlinkingSPs(prev => new Set([...prev, sp]))
                      blinkTimers.current[sp] = setTimeout(() => {
                        setBlinkingSPs(prev => { const n = new Set(prev); n.delete(sp); return n })
                      }, config.blinkCount * config.blinkSpeed * 2 + 400)
                    }}
                  >▶ ทดสอบกระพริบ</button>
                </div>
              </>}

              {/* ── เสียงประกาศ TTS ── */}
              <SSec>เสียงประกาศ (Text-to-Speech)</SSec>
              <SRow label="เปิดใช้เสียงประกาศ">
                <Tog checked={config.ttsEnabled} onChange={v => setConfig(c => ({ ...c, ttsEnabled: v }))} />
              </SRow>

              <SRow label="แสดง/อ่านชื่อคนไข้" hint="แสดงชื่อบนจอ + อ่านแทนเลขคิว">
                <div style={{ opacity: config.ttsEnabled ? 1 : 0.4, pointerEvents: config.ttsEnabled ? 'auto' : 'none' }}>
                  <Tog checked={config.ttsShowName} onChange={handleToggleShowName} />
                </div>
              </SRow>

              {config.ttsShowName && (
                <SRow label="ปิดนามสกุล (XXXX)" hint="แสดง XXXX แทน 4 ตัวท้ายนามสกุล">
                  <Tog checked={config.maskLastName} onChange={v => setConfig(c => ({ ...c, maskLastName: v }))} />
                </SRow>
              )}

              {config.ttsEnabled && <>
                <SRow label="แหล่งเสียง">
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      className={`qd-tts-src-btn${config.ttsSource !== 'server' ? ' active' : ''}`}
                      onClick={() => setConfig(c => ({ ...c, ttsSource: 'browser' }))}
                    >🌐 Browser (เครื่องนี้)</button>
                    <button
                      className={`qd-tts-src-btn${config.ttsSource === 'server' ? ' active' : ''}`}
                      onClick={() => setConfig(c => ({ ...c, ttsSource: 'server' }))}
                    >🖥 Server (Host)</button>
                  </div>
                </SRow>

                {config.ttsSource === 'server' && (
                  <div className="qd-tts-warn" style={{ background: 'rgba(0,188,100,0.12)', borderLeft: '3px solid #00c864' }}>
                    ✅ เสียงจะสังเคราะห์บนเครื่อง Host แล้วส่งไปทุกเครื่อง
                    {serverTtsVoices.length === 0 && <><br/><small>⚠ ไม่พบเสียง SAPI บน Host — ติดตั้ง Thai Language Pack</small></>}
                  </div>
                )}

                <div className="qd-tts-preview-wrap">
                  <div className="qd-tts-template">
                    <span className="qd-tts-seg edit">{config.ttsPrefix1 || '…'}</span>
                    <span className="qd-tts-seg var">A001</span>
                    <span className="qd-tts-seg edit">{config.ttsMiddle || '…'}</span>
                    <span className="qd-tts-seg var">1</span>
                    <span className="qd-tts-seg edit">{config.ttsSuffix || '…'}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <button className="qd-tts-play-btn" onClick={previewTTS}
                      disabled={previewState === 'loading'}
                      style={previewState === 'ok' ? { background: '#16a34a' } : previewState === 'err' ? { background: '#dc2626' } : {}}>
                      {previewState === 'loading' ? '⟳ กำลังสร้าง…' : previewState === 'ok' ? '✓ สำเร็จ' : previewState === 'err' ? '✗ ไม่สำเร็จ' : '▶ ทดสอบเสียง'}
                    </button>
                    {previewState === 'err' && previewError && (
                      <div style={{ fontSize: 11, color: '#fca5a5', background: 'rgba(220,38,38,0.15)', padding: '4px 8px', borderRadius: 6, wordBreak: 'break-all' }}>
                        {previewError}
                      </div>
                    )}
                  </div>
                </div>

                <SRow label="ข้อความก่อนเลขคิว">
                  <input className="input" value={config.ttsPrefix1}
                    onChange={e => setConfig(c => ({ ...c, ttsPrefix1: e.target.value }))} />
                </SRow>
                <SRow label="ข้อความก่อนเลขช่อง">
                  <input className="input" value={config.ttsMiddle}
                    onChange={e => setConfig(c => ({ ...c, ttsMiddle: e.target.value }))} />
                </SRow>
                <SRow label="ข้อความปิดท้าย">
                  <input className="input" value={config.ttsSuffix}
                    onChange={e => setConfig(c => ({ ...c, ttsSuffix: e.target.value }))} />
                </SRow>

                <SRow label="เสียง (Voice)">
                  {config.ttsSource === 'server' ? (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <select className="input" value={config.ttsServerVoiceName}
                        onChange={e => setConfig(c => ({ ...c, ttsServerVoiceName: e.target.value }))}
                        disabled={loadingVoices}>
                        <option value="">{loadingVoices ? 'กำลังโหลด…' : serverTtsVoices.length === 0 ? 'ไม่พบเสียง' : 'อัตโนมัติ (อาจารา ไทย)'}</option>
                        {serverTtsVoices.map(v => {
                          const labels: Record<string, string> = {
                            'th-TH-Google':          '🇹🇭 Google TTS (ไทย) — เร็ว ~400ms',
                            'th-TH-AcharaNeural':    '🇹🇭 อาจารา (ไทย หญิง) — Neural',
                            'th-TH-NiwatNeural':     '🇹🇭 นิวัตร (ไทย ชาย) — Neural',
                            'th-TH-PremwadeeNeural': '🇹🇭 เปรมวดี (ไทย หญิง) — Neural',
                          }
                          return <option key={v} value={v}>{labels[v] ?? v}</option>
                        })}
                      </select>
                      <button className="qd-tts-play-btn" onClick={refreshServerVoices} disabled={loadingVoices}
                        title="โหลดรายการเสียงใหม่" style={{ padding: '7px 10px', flexShrink: 0 }}>
                        {loadingVoices ? '⟳' : '🔄'}
                      </button>
                    </div>
                  ) : (
                  <select className="input" value={config.ttsVoiceName}
                    onChange={e => setConfig(c => ({ ...c, ttsVoiceName: e.target.value }))}>
                    <option value="">อัตโนมัติ (ไทย)</option>
                    {ttsVoices
                      .filter(v => v.lang.startsWith('th') || v.lang.startsWith('TH'))
                      .map(v => (
                        <option key={v.name} value={v.name}>
                          {v.name} {v.localService ? '' : '(online)'}
                        </option>
                      ))
                    }
                    {ttsVoices.filter(v => !v.lang.startsWith('th') && !v.lang.startsWith('TH')).length > 0 && (
                      <optgroup label="─── เสียงอื่น ───">
                        {ttsVoices
                          .filter(v => !v.lang.startsWith('th') && !v.lang.startsWith('TH'))
                          .map(v => (
                            <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
                          ))
                        }
                      </optgroup>
                    )}
                  </select>
                  )}
                </SRow>

                <SRow label={`ความเร็ว: ${config.ttsRate.toFixed(1)}x`}>
                  <input type="range" min="0.5" max="2" step="0.1" value={config.ttsRate}
                    onChange={e => setConfig(c => ({ ...c, ttsRate: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
                <SRow label={`ระดับเสียง: ${Math.round(config.ttsPitch * 100)}%`}>
                  <input type="range" min="0.5" max="2" step="0.1" value={config.ttsPitch}
                    onChange={e => setConfig(c => ({ ...c, ttsPitch: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>
                <SRow label={`ความดัง: ${Math.round(config.ttsVolume * 100)}%`}>
                  <input type="range" min="0" max="1" step="0.05" value={config.ttsVolume}
                    onChange={e => setConfig(c => ({ ...c, ttsVolume: Number(e.target.value) }))}
                    className="qd-slider" />
                </SRow>

                {ttsVoices.filter(v => v.lang.startsWith('th')).length === 0 && (
                  <div className="qd-tts-warn">
                    ⚠ ไม่พบเสียงภาษาไทย — กรุณาติดตั้ง Thai Language Pack บน Windows<br/>
                    <small>Settings → Time &amp; Language → Language → Add Thai → Speech</small>
                  </div>
                )}
              </>}

              {/* ── ข้อความกำหนดเองได้ ลอยกึ่งกลางจอ ── */}
              <SSec>ข้อความกำหนดเอง (ลอยกึ่งกลางจอ)</SSec>
              <SRow label="ข้อความ" hint="เว้นว่าง = ไม่แสดง">
                <input type="text" value={config.customMessageText}
                  onChange={e => setConfig(c => ({ ...c, customMessageText: e.target.value }))}
                  className="input" />
              </SRow>
              <SRow label={`ขนาดตัวอักษร: ${config.customMessageFontSize}vw`} hint="ลากแถบ หรือพิมพ์ตัวเลขเองได้ไม่จำกัด">
                <div className="qd-slider-with-number">
                  <input type="range" min="1" max="30" step="0.5" value={Math.min(config.customMessageFontSize, 30)}
                    onChange={e => setConfig(c => ({ ...c, customMessageFontSize: Number(e.target.value) }))}
                    className="qd-slider" />
                  <input type="number" min="0.5" step="0.5" value={config.customMessageFontSize}
                    onChange={e => setConfig(c => ({ ...c, customMessageFontSize: Math.max(0.5, Number(e.target.value) || 0.5) }))}
                    className="input qd-slider-number" />
                </div>
              </SRow>
              <SRow label="สีตัวอักษร">
                <CInput value={config.customMessageColor} onChange={v => setConfig(c => ({ ...c, customMessageColor: v }))} />
              </SRow>

              {/* ── ประกาศด้านล่าง (Footer) ── */}
              <SSec>ประกาศด้านล่าง (Footer)</SSec>
              <SRow label={`ความสูงแถบประกาศ: ${config.footerHeight}px`}>
                <input type="range" min="24" max="400" step="2" value={config.footerHeight}
                  onChange={e => setConfig(c => ({ ...c, footerHeight: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>
              <SRow label="แสดงแถบประกาศ">
                <Tog checked={config.showFooter} onChange={v => setConfig(c => ({ ...c, showFooter: v }))} />
              </SRow>
              <SRow label="ข้อความประกาศ">
                <input className="input" value={config.marqueeText}
                  onChange={e => setConfig(c => ({ ...c, marqueeText: e.target.value }))} />
              </SRow>
              <SRow label={`ขนาดตัวอักษร: ${config.footerFontSize}px`}>
                <input type="range" min="12" max="120" step="1" value={config.footerFontSize}
                  onChange={e => setConfig(c => ({ ...c, footerFontSize: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>
              <SRow label={`ความเร็ว: ${config.footerScrollSpeed}s`}>
                <input type="range" min="5" max="120" step="5" value={config.footerScrollSpeed}
                  onChange={e => setConfig(c => ({ ...c, footerScrollSpeed: Number(e.target.value) }))}
                  className="qd-slider" />
              </SRow>
              <SRow label="สีพื้นหลัง Footer">
                <CInput value={config.footerBg} onChange={v => setConfig(c => ({ ...c, footerBg: v }))} />
              </SRow>
              <SRow label="สีข้อความ Footer">
                <CInput value={config.footerTextColor} onChange={v => setConfig(c => ({ ...c, footerTextColor: v }))} />
              </SRow>
            </div>
            <div className="qd-panel-ft">
              {saveDefaultMsg && <span className="qd-default-msg">{saveDefaultMsg}</span>}
              <button className="btn btn-ghost" onClick={() => setShowSettings(false)}>ยกเลิก</button>
              <button className="btn qd-btn-default" onClick={saveAsDefault}
                title={URL_DISPLAY_ID ? `บันทึกการตั้งค่าเฉพาะจอนี้ (${config.displayConfigName || URL_DISPLAY_ID})` : 'บันทึกเป็นค่าเริ่มต้นของระบบ (ทุกเครื่อง)'}>
                {URL_DISPLAY_ID ? '💾 บันทึกการตั้งค่าจอนี้' : '📌 ตั้งเป็นค่าเริ่มต้น'}
              </button>
              <button className="btn btn-primary" onClick={saveConfig}>💾 บันทึกและปิด</button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Password Dialog: ยืนยันเปิดแสดงชื่อคนไข้ ─── */}
      {showNamePwdDialog && (
        <div className="qd-overlay" style={{ zIndex: 1000 }} onClick={() => setShowNamePwdDialog(false)}>
          <div className="qd-pwd-modal" onClick={e => e.stopPropagation()}>
            <div className="qd-pwd-icon">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                <rect x="3" y="11" width="18" height="11" rx="2" stroke="#F57C00" strokeWidth="2"/>
                <path d="M7 11V7a5 5 0 0 1 10 0v4" stroke="#F57C00" strokeWidth="2" strokeLinecap="round"/>
              </svg>
            </div>
            <h3 className="qd-pwd-title">ยืนยันการเปิดใช้งาน</h3>
            <p className="qd-pwd-desc">กรอกรหัสผ่านเพื่อเปิดฟังก์ชันแสดงชื่อคนไข้</p>
            <input
              ref={namePwdRef}
              className={`input qd-pwd-input${namePwdError ? ' error' : ''}`}
              type="password"
              placeholder="รหัสผ่าน"
              value={namePwd}
              onChange={e => { setNamePwd(e.target.value); setNamePwdError(false) }}
              onKeyDown={e => { if (e.key === 'Enter') confirmNamePwd(); if (e.key === 'Escape') setShowNamePwdDialog(false) }}
            />
            {namePwdError && <p className="qd-pwd-error">รหัสผ่านไม่ถูกต้อง</p>}
            <div className="qd-pwd-actions">
              <button className="btn btn-ghost" onClick={() => setShowNamePwdDialog(false)}>ยกเลิก</button>
              <button className="btn btn-primary" onClick={confirmNamePwd}>ยืนยัน</button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}

function SRow({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="qd-setting-row">
      <label>{label}{hint && <span style={{ fontSize: 11, color: '#90A4AE', fontWeight: 400, marginLeft: 5 }}>({hint})</span>}</label>
      {children}
    </div>
  )
}

function SSec({ children }: { children: React.ReactNode }) {
  return <div className="qd-section-label">{children}</div>
}

function CInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="color-row">
      <input type="color" value={value} onChange={e => onChange(e.target.value)} />
      <input className="input" value={value} onChange={e => onChange(e.target.value)} style={{ flex: 1 }} />
    </div>
  )
}

function Tog({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="qd-toggle">
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
      <span className="toggle-track" />
    </label>
  )
}
