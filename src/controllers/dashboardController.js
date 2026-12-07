import { Appointment } from '../models/Appointment.js'
import { AuditLog } from '../models/AuditLog.js'
import { Department } from '../models/Department.js'
import { Doctor } from '../models/Doctor.js'
import { LabReport } from '../models/LabReport.js'
import { Patient } from '../models/Patient.js'

const PALETTE = [
  '#0d9488',
  '#10b981',
  '#0ea5e9',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
]

function toIsoDate(date) {
  return date.toISOString().slice(0, 10)
}

function getShortDayLabel(date) {
  return date.toLocaleDateString('en-US', { weekday: 'short' })
}

function formatRelativeTime(dateInput) {
  if (!dateInput) return ''
  const diffMs = Date.now() - new Date(dateInput).getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 7) return `${days}d ago`
  return new Date(dateInput).toISOString().slice(0, 10)
}

export async function getDashboardSummary(req, res, next) {
  try {
    const range = req.query.range === '30d' ? '30d' : '7d'
    const today = new Date()
    const todayStr = toIsoDate(today)

    const [
      totalPatients,
      activePatients,
      totalDoctors,
      activeDoctors,
      totalAppointments,
      todayAppointments,
      totalLabReports,
      publishedLabReports,
      allAppointments,
      allPatients,
      allDoctors,
      allDepartments,
      recentAuditLogs,
      loginAuditLogs,
    ] = await Promise.all([
      Patient.countDocuments(),
      Patient.countDocuments({ status: 'Active' }),
      Doctor.countDocuments(),
      Doctor.countDocuments({ status: 'Active' }),
      Appointment.countDocuments(),
      Appointment.countDocuments({ date: todayStr }),
      LabReport.countDocuments(),
      LabReport.countDocuments({ status: 'Published' }),
      Appointment.find({}, 'date department createdAt').lean(),
      Patient.find({}, 'createdAt').lean(),
      Doctor.find({}, 'department').lean(),
      Department.find({}, 'name').lean(),
      AuditLog.find().sort({ createdAt: -1 }).limit(6).lean(),
      AuditLog.find(
        { eventType: { $in: ['AUTH_LOGIN', 'LOGIN'] } },
        'createdAt'
      )
        .sort({ createdAt: -1 })
        .lean(),
    ])

    const kpiStats = [
      {
        id: 'patients',
        title: 'Total Patients',
        value: totalPatients.toLocaleString(),
        growth: `${activePatients} active`,
        icon: 'users',
      },
      {
        id: 'doctors',
        title: 'Active Doctors',
        value: activeDoctors.toLocaleString(),
        growth: `${totalDoctors} total`,
        icon: 'stethoscope',
      },
      {
        id: 'appointments',
        title: 'Appointments',
        value: totalAppointments.toLocaleString(),
        growth: `${todayAppointments} today`,
        icon: 'calendar',
      },
      {
        id: 'reports',
        title: 'Lab Reports',
        value: totalLabReports.toLocaleString(),
        growth: `${publishedLabReports} published`,
        icon: 'file-text',
      },
    ]

    // Build Weekly / 30-day Overview series
    const overview = []
    if (range === '7d') {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(today)
        d.setDate(today.getDate() - i)
        const key = toIsoDate(d)
        const apptCount = allAppointments.filter((a) => {
          const aDate = a.date || (a.createdAt ? toIsoDate(new Date(a.createdAt)) : '')
          return aDate === key
        }).length
        const patientCount = allPatients.filter((p) => {
          const pDate = p.createdAt ? toIsoDate(new Date(p.createdAt)) : ''
          return pDate === key
        }).length
        overview.push({
          day: getShortDayLabel(d),
          date: key,
          appointments: apptCount,
          patients: patientCount,
        })
      }
    } else {
      // 30 days grouped into 6 buckets of 5 days each
      for (let b = 5; b >= 0; b--) {
        const end = new Date(today)
        end.setDate(today.getDate() - b * 5)
        const start = new Date(end)
        start.setDate(end.getDate() - 4)
        const startStr = toIsoDate(start)
        const endStr = toIsoDate(end)

        const apptCount = allAppointments.filter((a) => {
          const aDate = a.date || (a.createdAt ? toIsoDate(new Date(a.createdAt)) : '')
          return aDate >= startStr && aDate <= endStr
        }).length
        const patientCount = allPatients.filter((p) => {
          const pDate = p.createdAt ? toIsoDate(new Date(p.createdAt)) : ''
          return pDate >= startStr && pDate <= endStr
        }).length

        overview.push({
          day: end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          date: `${startStr} to ${endStr}`,
          appointments: apptCount,
          patients: patientCount,
        })
      }
    }

    // Department Distribution (prefer Appointments by department, fallback to Doctors by department)
    const deptCounts = new Map()
    const sourceItems =
      allAppointments.length > 0 ? allAppointments : allDoctors
    for (const item of sourceItems) {
      const dept = item.department?.trim() || 'General'
      deptCounts.set(dept, (deptCounts.get(dept) || 0) + 1)
    }
    if (deptCounts.size === 0 && allDepartments.length > 0) {
      for (const d of allDepartments) {
        deptCounts.set(d.name, 0)
      }
    }

    const totalDeptCount = Array.from(deptCounts.values()).reduce(
      (sum, v) => sum + v,
      0
    )
    const sortedDepts = Array.from(deptCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)

    const departmentDistribution = {
      total: totalDeptCount,
      items: sortedDepts.map(([name, count], idx) => ({
        name,
        count,
        percent:
          totalDeptCount > 0 ? Math.round((count / totalDeptCount) * 100) : 0,
        color: PALETTE[idx % PALETTE.length],
      })),
    }

    // Recent Activities from AuditLog
    const recentActivities = recentAuditLogs.map((log) => ({
      id: log._id.toString(),
      text: `${log.action}${log.actor ? ` — ${log.actor}` : ''}`,
      module: log.module,
      time: formatRelativeTime(log.createdAt),
    }))

    // Login Activity over last 7 days
    const loginActivity = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(today.getDate() - i)
      const key = toIsoDate(d)
      const count = loginAuditLogs.filter((l) => {
        const lDate = l.createdAt ? toIsoDate(new Date(l.createdAt)) : ''
        return lDate === key
      }).length
      loginActivity.push({
        day: getShortDayLabel(d),
        date: key,
        count,
      })
    }

    return res.status(200).json({
      success: true,
      kpiStats,
      overview,
      departmentDistribution,
      recentActivities,
      loginActivity,
    })
  } catch (err) {
    return next(err)
  }
}
