import React, { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import {
  BookOpen, Download, ChevronDown, ChevronRight,
  LogIn, LayoutDashboard, Upload, Search, Archive,
  FolderArchive, BarChart2, ClipboardList, Users,
  Building2, Settings, Shield, HelpCircle, Lightbulb,
  CheckCircle, AlertTriangle, Info, Star
} from 'lucide-react'
import toast from 'react-hot-toast'
import { guideAPI } from '../services/api'

// ── Role badge colours ────────────────────────────────────────────────────────
const ROLE_STYLES = {
  super_admin:      'bg-purple-100 text-purple-800 border border-purple-300',
  controller_admin: 'bg-blue-100   text-blue-800   border border-blue-300',
  archival_user:    'bg-green-100  text-green-800  border border-green-300',
  hod_viewer:       'bg-orange-100 text-orange-800 border border-orange-300',
}
const ROLE_LABELS = {
  super_admin:      'Super Admin',
  controller_admin: 'Controller',
  archival_user:    'Archival User',
  hod_viewer:       'HOD / Viewer',
}

function RoleBadge({ role }) {
  return (
    <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full ${ROLE_STYLES[role] || 'bg-gray-100 text-gray-700'}`}>
      {ROLE_LABELS[role] || role}
    </span>
  )
}

// ── Callout box ───────────────────────────────────────────────────────────────
function Callout({ type = 'info', children }) {
  const styles = {
    info:    { bg: 'bg-blue-50  border-blue-400',  icon: <Info size={16} className="text-blue-500 flex-shrink-0 mt-0.5" /> },
    tip:     { bg: 'bg-green-50 border-green-400', icon: <Lightbulb size={16} className="text-green-600 flex-shrink-0 mt-0.5" /> },
    warning: { bg: 'bg-amber-50 border-amber-400', icon: <AlertTriangle size={16} className="text-amber-600 flex-shrink-0 mt-0.5" /> },
    success: { bg: 'bg-teal-50  border-teal-400',  icon: <CheckCircle size={16} className="text-teal-600 flex-shrink-0 mt-0.5" /> },
  }
  const { bg, icon } = styles[type] || styles.info
  return (
    <div className={`flex gap-3 border-l-4 rounded-r-lg p-3 mb-4 text-sm ${bg}`}>
      {icon}
      <div className="text-gray-700 leading-relaxed">{children}</div>
    </div>
  )
}

// ── Step list ─────────────────────────────────────────────────────────────────
function Steps({ items }) {
  return (
    <ol className="space-y-2 mb-4">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3 text-sm text-gray-700">
          <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold">
            {i + 1}
          </span>
          <span className="mt-0.5 leading-relaxed">{item}</span>
        </li>
      ))}
    </ol>
  )
}

// ── Bullet list ───────────────────────────────────────────────────────────────
function Bullets({ items }) {
  return (
    <ul className="space-y-1.5 mb-4 ml-2">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2 text-sm text-gray-700">
          <span className="text-blue-500 flex-shrink-0 mt-0.5">•</span>
          <span className="leading-relaxed">{item}</span>
        </li>
      ))}
    </ul>
  )
}

// ── Table ─────────────────────────────────────────────────────────────────────
function GuideTable({ headers, rows }) {
  return (
    <div className="overflow-x-auto mb-4 rounded-lg border border-gray-200">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-[#1e3a5f] text-white">
            {headers.map((h, i) => (
              <th key={i} className="px-4 py-2.5 text-left font-semibold text-xs">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
              {row.map((cell, j) => (
                <td key={j} className="px-4 py-2 text-gray-700 border-t border-gray-100">{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ── Collapsible section ───────────────────────────────────────────────────────
function Section({ id, icon: Icon, title, badge, iconColor = 'text-blue-600', children }) {
  const [open, setOpen] = useState(true)
  return (
    <div id={id} className="card mb-4 overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-gray-50 transition-colors"
      >
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center bg-gray-100 ${iconColor}`}>
          <Icon size={17} />
        </div>
        <span className="flex-1 font-semibold text-gray-800 text-base">{title}</span>
        {badge && (
          <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full mr-2">{badge}</span>
        )}
        {open
          ? <ChevronDown size={16} className="text-gray-400" />
          : <ChevronRight size={16} className="text-gray-400" />
        }
      </button>
      {open && (
        <div className="px-5 pb-5 border-t border-gray-100 pt-4">
          {children}
        </div>
      )}
    </div>
  )
}

// ── Sub-section heading ───────────────────────────────────────────────────────
function SubSection({ title }) {
  return (
    <h4 className="text-sm font-semibold text-blue-700 mb-2 mt-4 pb-1 border-b border-blue-100 flex items-center gap-1.5">
      <Star size={12} className="text-blue-400" /> {title}
    </h4>
  )
}

// ── FAQ Item ──────────────────────────────────────────────────────────────────
function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border border-gray-200 rounded-lg mb-2 overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-4 py-3 text-left bg-blue-50 hover:bg-blue-100 transition-colors"
      >
        <HelpCircle size={14} className="text-blue-500 flex-shrink-0" />
        <span className="flex-1 text-sm font-medium text-gray-800">{q}</span>
        {open ? <ChevronDown size={14} className="text-gray-400" /> : <ChevronRight size={14} className="text-gray-400" />}
      </button>
      {open && (
        <div className="px-4 py-3 text-sm text-gray-700 leading-relaxed bg-white border-t border-gray-100">
          {a}
        </div>
      )}
    </div>
  )
}

// ── TOC Item ──────────────────────────────────────────────────────────────────
function TocItem({ href, label, roles = [] }) {
  return (
    <a
      href={`#${href}`}
      onClick={e => {
        e.preventDefault()
        document.getElementById(href)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }}
      className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 transition-colors group"
    >
      <span className="group-hover:translate-x-0.5 transition-transform">{label}</span>
      <span className="ml-auto flex gap-1">
        {roles.map(r => <RoleBadge key={r} role={r} />)}
      </span>
    </a>
  )
}

// ════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ════════════════════════════════════════════════════════════════════════════
export default function UserGuide() {
  const { user } = useAuth()
  const [downloading, setDownloading] = useState(false)

  const handleDownloadPdf = async () => {
    setDownloading(true)
    try {
      const res = await guideAPI.downloadPdf()
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      const a = document.createElement('a')
      a.href = url
      a.download = 'Fintale-Archive-Vault-User-Guide.pdf'
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      toast.success('User guide downloaded successfully!')
    } catch (err) {
      toast.error('Failed to download guide. Please try again.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto">

      {/* ── Hero Banner ─────────────────────────────────────────────────────── */}
      <div className="rounded-2xl mb-6 overflow-hidden shadow-lg"
           style={{ background: 'linear-gradient(135deg, #1e3a5f 0%, #2563eb 100%)' }}>
        <div className="flex flex-col md:flex-row items-center gap-6 px-8 py-8">
          <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center flex-shrink-0">
            <BookOpen size={34} className="text-white" />
          </div>
          <div className="flex-1 text-center md:text-left">
            <h1 className="text-2xl font-bold text-white mb-1">User Guide</h1>
            <p className="text-blue-200 text-sm leading-relaxed">
              Complete reference for all features of Fintale Archive Vault.
              {user && (
                <> Showing as <RoleBadge role={user.role} /> — sections are marked by access level.</>
              )}
            </p>
          </div>
          <button
            onClick={handleDownloadPdf}
            disabled={downloading}
            className="flex items-center gap-2 bg-white text-blue-700 font-semibold px-5 py-2.5 rounded-xl hover:bg-blue-50 transition-colors shadow-md disabled:opacity-60 disabled:cursor-not-allowed flex-shrink-0"
          >
            <Download size={17} className={downloading ? 'animate-bounce' : ''} />
            {downloading ? 'Generating PDF…' : 'Download PDF'}
          </button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">

        {/* ── Table of Contents (sticky sidebar) ──────────────────────────── */}
        <aside className="lg:w-64 flex-shrink-0">
          <div className="card p-3 lg:sticky lg:top-4">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider px-3 mb-2">Contents</p>
            <TocItem href="s-roles"       label="1. User Roles"          roles={['super_admin','controller_admin','archival_user','hod_viewer']} />
            <TocItem href="s-login"       label="2. Logging In"          />
            <TocItem href="s-dashboard"   label="3. Dashboard"           />
            <TocItem href="s-import"      label="4. Master Import"       roles={['super_admin','controller_admin']} />
            <TocItem href="s-search"      label="5. Search & Archive"    roles={['super_admin','controller_admin','archival_user']} />
            <TocItem href="s-log"         label="6. Archive Log"         />
            <TocItem href="s-archived"    label="7. Archived Records"    />
            <TocItem href="s-reports"     label="8. Reports"             roles={['super_admin','controller_admin']} />
            <TocItem href="s-audit"       label="9. Audit Log"           roles={['super_admin','controller_admin']} />
            <TocItem href="s-users"       label="10. User Management"    roles={['super_admin']} />
            <TocItem href="s-departments" label="11. Departments"        roles={['super_admin']} />
            <TocItem href="s-config"      label="12. Archive Config"     roles={['super_admin']} />
            <TocItem href="s-tips"        label="13. Tips & Practices"   />
            <TocItem href="s-faq"         label="14. FAQ"                />
            <div className="mt-3 pt-3 border-t border-gray-100 px-3">
              <button
                onClick={handleDownloadPdf}
                disabled={downloading}
                className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white text-sm font-medium px-3 py-2 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-60"
              >
                <Download size={14} />
                {downloading ? 'Generating…' : 'Download PDF'}
              </button>
            </div>
          </div>
        </aside>

        {/* ── Main Content ─────────────────────────────────────────────────── */}
        <div className="flex-1 min-w-0">

          {/* ── 1. User Roles ───────────────────────────────────────────────── */}
          <Section id="s-roles" icon={Shield} title="1. User Roles & Permissions" iconColor="text-purple-600">
            <p className="text-sm text-gray-600 mb-3 leading-relaxed">
              The system uses four roles. The sidebar and available actions automatically adapt to the
              logged-in user's role — you only see what you need.
            </p>
            <GuideTable
              headers={['Role', 'Label', 'What They Can Do']}
              rows={[
                [<RoleBadge role="super_admin" />, 'Super Admin', 'Full access — all features, user management, departments, and system config.'],
                [<RoleBadge role="controller_admin" />, 'Controller', 'Master import, search & archive, reports, audit log, archive log.'],
                [<RoleBadge role="archival_user" />, 'Archival User', 'Search & archive records, view archive log and archived records.'],
                [<RoleBadge role="hod_viewer" />, 'HOD / Viewer', 'View-only access to archive log and archived records.'],
              ]}
            />
            <Callout type="info">
              Non-admin users only see records from their assigned department. Super Admins have
              system-wide visibility across all departments.
            </Callout>
          </Section>

          {/* ── 2. Logging In ──────────────────────────────────────────────── */}
          <Section id="s-login" icon={LogIn} title="2. Logging In" iconColor="text-green-600">
            <p className="text-sm text-gray-600 mb-3">
              Open the application URL in your browser. If not authenticated, you'll be taken to the Login page.
            </p>
            <SubSection title="Steps" />
            <Steps items={[
              'Enter your Username (e.g., admin, john_arch).',
              'Enter your Password — it is case-sensitive.',
              'Click "Sign In". On success you are redirected to the Dashboard.',
              'Your session lasts 8 hours and then expires automatically.',
            ]} />
            <Callout type="warning">
              After 20 failed login attempts in 15 minutes, the login page is rate-limited. Wait 15 minutes
              or contact your Super Admin if you are locked out.
            </Callout>
            <SubSection title="Forgot Password" />
            <p className="text-sm text-gray-600">
              Contact your <strong>Super Admin</strong> to reset your password. There is no self-service
              reset. The admin can update it from User Management.
            </p>
          </Section>

          {/* ── 3. Dashboard ───────────────────────────────────────────────── */}
          <Section id="s-dashboard" icon={LayoutDashboard} title="3. Dashboard Overview" iconColor="text-blue-600">
            <p className="text-sm text-gray-600 mb-3">
              The Dashboard is your home screen — a real-time overview of system status and quick shortcuts.
            </p>
            <SubSection title="Widgets" />
            <Bullets items={[
              'Total Records — All master records in the system.',
              'Archived Today — Records processed for archival today.',
              'Pending Archival — Records uploaded but not yet archived.',
              'Total Users (Super Admin only) — Count of active system users.',
              'Recent Archive Activity — Latest 10 archive operations.',
              'Department Progress — Archive completion % per department.',
              'Quick Actions — One-click shortcuts to common tasks.',
            ]} />
            <Callout type="info">
              HOD Viewers see a simplified dashboard with log statistics only. Super Admins see the full
              system-wide view including user counts and all departments.
            </Callout>
          </Section>

          {/* ── 4. Master Import ───────────────────────────────────────────── */}
          <Section id="s-import" icon={Upload} title="4. Master Import" badge="Controller + Super Admin" iconColor="text-indigo-600">
            <p className="text-sm text-gray-600 mb-3 leading-relaxed">
              Master Import is the entry point for all records. Upload an Excel file with voucher/vendor
              data — these records then become searchable and archivable.
            </p>
            <SubSection title="How to Upload" />
            <Steps items={[
              'Navigate to "Master Import" in the sidebar.',
              'Click "Choose File" and select your Excel file (.xlsx or .xls).',
              'Click "Inspect Headers" to preview the columns — verify they look correct.',
              'Click "Upload" to import the records.',
              'A progress bar shows the upload status. Confirm the count of imported records.',
              'Each upload creates a Batch that you can manage below the upload form.',
            ]} />
            <SubSection title="Excel File Requirements" />
            <Bullets items={[
              'Format: .xlsx or .xls only.',
              'Row 1 must be the column header row.',
              'Column names are mapped case-insensitively (e.g. "Voucher No", "VOUCHER NO" both work).',
              'Maximum file size: 50 MB.',
              'Blank rows are skipped automatically.',
              'Use a clean, flat table — avoid merged cells or complex formatting.',
            ]} />
            <SubSection title="Managing Batches" />
            <GuideTable
              headers={['Action', 'What It Does']}
              rows={[
                ['Lock Batch', 'Prevents the batch from being deleted. Use after verifying the data.'],
                ['Delete Batch', 'Removes the batch and all its records. Only works on unlocked batches.'],
                ['Inspect Batch', 'View individual records within the batch.'],
              ]}
            />
            <Callout type="tip">
              Lock all batches immediately after confirming the upload is correct. This prevents accidental
              data loss and signals that the records are approved for archival.
            </Callout>
          </Section>

          {/* ── 5. Search & Archive ─────────────────────────────────────────── */}
          <Section id="s-search" icon={Search} title="5. Search & Archive" badge="Controller + Archival User" iconColor="text-green-600">
            <p className="text-sm text-gray-600 mb-3 leading-relaxed">
              This is the core archival workflow. Search for records, select them, fill in physical storage
              details, and submit them for archival.
            </p>
            <SubSection title="Step-by-Step Workflow" />
            <Steps items={[
              'Go to "Search & Archive" in the sidebar.',
              'Use the search filters to locate the records you want to archive.',
              'Select records using the checkboxes on the left of each row.',
              'Fill in the Archive Details panel: Box Number (required), Shelf, Rack, Room, Remarks.',
              'Click "Archive Selected" to submit.',
              'A confirmation dialog appears — review and confirm.',
              'Archived records disappear from search results and appear in the Archive Log.',
            ]} />
            <SubSection title="Search Filters" />
            <Bullets items={[
              'Department (Super Admin sees all; others see their own).',
              'Vendor Name — partial match.',
              'Voucher Number — exact or partial match.',
              'Date Range — filter by voucher date or upload date.',
              'Custom Columns — extra searchable columns configured for your department.',
              'Status — defaults to "Pending" (unarchived) records only.',
            ]} />
            <SubSection title="Archive Detail Fields" />
            <GuideTable
              headers={['Field', 'Required', 'Purpose']}
              rows={[
                ['Box Number', 'Yes', 'Physical box identifier where records are stored'],
                ['Shelf', 'No', 'Shelf within the storage room'],
                ['Rack', 'No', 'Rack number on the shelf'],
                ['Room', 'No', 'Storage room identifier'],
                ['Remarks', 'No', 'Optional notes (e.g., "Original", "Damaged cover")'],
              ]}
            />
            <Callout type="info">
              Once archived, records become immutable. Only a Super Admin (or a user with "archive edit"
              permission) can update the physical location details later.
            </Callout>
            <SubSection title="Flagging for Review" />
            <p className="text-sm text-gray-600">
              If you notice an issue with an archived entry, flag it for review from the Archive Log.
              A Controller or Super Admin can then resolve the flag after investigation.
            </p>
          </Section>

          {/* ── 6. Archive Log ──────────────────────────────────────────────── */}
          <Section id="s-log" icon={Archive} title="6. Archive Log" iconColor="text-amber-600">
            <p className="text-sm text-gray-600 mb-3 leading-relaxed">
              The Archive Log is an immutable history of every archival operation. It cannot be edited —
              it is the permanent audit trail of what was archived, by whom, and where it is stored.
            </p>
            <SubSection title="Columns in the Log" />
            <Bullets items={[
              'Date & Time of archival.',
              'Archived By — which user submitted the records.',
              'Department — which department the records belong to.',
              'Voucher Number, Vendor Name, and other record details.',
              'Box Number, Shelf, Rack, Room — physical storage location.',
              'Remarks — notes entered at archival time.',
              'Review Flag — whether the entry has been flagged for investigation.',
            ]} />
            <SubSection title="Available Filters" />
            <Bullets items={[
              'Date range (from / to).',
              'Department filter.',
              'Status: All / Flagged / Resolved.',
              'Search by voucher number or vendor name.',
            ]} />
            <SubSection title="Actions by Role" />
            <GuideTable
              headers={['Action', 'Who Can Do It']}
              rows={[
                ['View all entries', 'All roles'],
                ['Flag entry for review', 'All roles'],
                ['Resolve a review flag', 'Super Admin, Controller'],
                ['Update box/shelf location', 'Super Admin, authorized Archival Users'],
                ['Delete an archive entry', 'Super Admin only'],
              ]}
            />
          </Section>

          {/* ── 7. Archived Records ─────────────────────────────────────────── */}
          <Section id="s-archived" icon={FolderArchive} title="7. Archived Records" iconColor="text-teal-600">
            <p className="text-sm text-gray-600 mb-3 leading-relaxed">
              A searchable, filterable gallery of all fully archived records. This is the "finished" view —
              records here have been processed and physically stored.
            </p>
            <SubSection title="Features" />
            <Bullets items={[
              'Search by voucher number, vendor name, department, or date range.',
              'View all archive details including physical storage location.',
              'Download attached documents (scanned copies, invoices) if any were uploaded.',
              'Export the list to Excel for reporting.',
              'Paginated view for large record sets.',
            ]} />
            <Callout type="tip">
              If a scanned copy was attached, a paperclip icon appears next to the record. Click it to
              view or download all files associated with that voucher.
            </Callout>
          </Section>

          {/* ── 8. Reports ──────────────────────────────────────────────────── */}
          <Section id="s-reports" icon={BarChart2} title="8. Reports" badge="Controller + Super Admin" iconColor="text-purple-600">
            <p className="text-sm text-gray-600 mb-3 leading-relaxed">
              The Reports module provides data-driven insights into archival activity, workloads, and
              trends. All reports are exportable as PDF or Excel.
            </p>

            <SubSection title="Monthly Archive Report" />
            <p className="text-sm text-gray-600 mb-3">
              Month-by-month archival counts, department breakdown, and comparison with prior months.
              Use this to track SLA compliance and archival velocity.
            </p>

            <SubSection title="Pending Archival Report" />
            <p className="text-sm text-gray-600 mb-3">
              Lists all master records uploaded but not yet archived. Filter by department to assign
              workloads to archival staff.
            </p>

            <SubSection title="Remarks Report" />
            <p className="text-sm text-gray-600 mb-3">
              Aggregates all remarks entered during archival. Useful for identifying recurring issues
              or special handling patterns across departments.
            </p>

            <SubSection title="Employee Performance Report" />
            <p className="text-sm text-gray-600 mb-3">
              Per-user archival counts over a selected period. Use for performance reviews and workload
              distribution analysis. Exportable as a PDF with formatted tables.
            </p>

            <SubSection title="How to Export" />
            <Steps items={[
              'Apply filters (date range, department) to narrow the data.',
              'Click "Export PDF" for a formatted report document.',
              'Click "Export Excel" for a spreadsheet (.xlsx).',
              'The file downloads automatically to your browser\'s default download folder.',
            ]} />
          </Section>

          {/* ── 9. Audit Log ────────────────────────────────────────────────── */}
          <Section id="s-audit" icon={ClipboardList} title="9. Audit Log" badge="Controller + Super Admin" iconColor="text-red-600">
            <p className="text-sm text-gray-600 mb-3 leading-relaxed">
              The Audit Log records every significant action in the system — who did what, when, and from
              which IP. This is used for security reviews and compliance audits.
            </p>
            <SubSection title="What Is Logged" />
            <Bullets items={[
              'User logins and logouts (with IP address).',
              'Record archival submissions.',
              'Master file uploads and deletions.',
              'User creation, updates, and role changes.',
              'Department creation and configuration changes.',
              'Review flag creation and resolution.',
            ]} />
            <Callout type="warning">
              The Audit Log is append-only — it cannot be cleared or modified by any user, including
              Super Admins. It is designed as a tamper-proof compliance record.
            </Callout>
            <SubSection title="Filters & Export" />
            <Bullets items={[
              'Filter by date range, action type, and specific user.',
              'Export as Excel for external compliance reporting.',
              'Paginated for large audit histories.',
            ]} />
          </Section>

          {/* ── 10. User Management ─────────────────────────────────────────── */}
          <Section id="s-users" icon={Users} title="10. User Management" badge="Super Admin only" iconColor="text-blue-700">
            <p className="text-sm text-gray-600 mb-3 leading-relaxed">
              Create and manage user accounts, assign roles and departments, and control access permissions.
            </p>
            <SubSection title="Creating a New User" />
            <Steps items={[
              'Go to "User Management" in the sidebar.',
              'Click "Add User".',
              'Fill in: Full Name, Username, Password, Role, Department.',
              'Click "Create User". The account is immediately active.',
            ]} />
            <SubSection title="User Fields Reference" />
            <GuideTable
              headers={['Field', 'Description']}
              rows={[
                ['Full Name', 'Display name shown throughout the app.'],
                ['Username', 'Login ID — must be unique, no spaces.'],
                ['Password', 'Min 8 characters. Stored as a bcrypt hash — never readable.'],
                ['Role', 'super_admin / controller_admin / archival_user / hod_viewer'],
                ['Department', 'Which department\'s records the user can access.'],
                ['Archive Edit', 'Allow archival_user to update archive location fields after submission.'],
                ['Status', 'Active (can log in) or Inactive (blocked from login).'],
              ]}
            />
            <Callout type="info">
              Disabling (setting Inactive) a user immediately blocks login without deleting their history.
              All their past archive records are preserved in the log.
            </Callout>
          </Section>

          {/* ── 11. Departments ─────────────────────────────────────────────── */}
          <Section id="s-departments" icon={Building2} title="11. Department Management" badge="Super Admin only" iconColor="text-indigo-600">
            <p className="text-sm text-gray-600 mb-3 leading-relaxed">
              Departments segment the organisation for archival purposes. Each user belongs to one department
              and can only see records from that department (unless Super Admin).
            </p>
            <SubSection title="Managing Departments" />
            <Steps items={[
              'Go to "Departments" in the sidebar.',
              'Click "Add Department" and enter a Name and optional Code (short identifier).',
              'Save — the department is immediately available for user and record assignment.',
              'Edit an existing department using the pencil icon.',
              'Departments with assigned users or records cannot be deleted.',
            ]} />
            <Callout type="tip">
              Set up all departments before creating users. A well-structured department hierarchy
              makes reports and access control much more effective.
            </Callout>
          </Section>

          {/* ── 12. Archive Config ──────────────────────────────────────────── */}
          <Section id="s-config" icon={Settings} title="12. Archive Configuration" badge="Super Admin only" iconColor="text-gray-600">
            <p className="text-sm text-gray-600 mb-3 leading-relaxed">
              Customize the archival form and search experience per department. Different departments
              can have different visible fields, searchable columns, and pre-defined remarks.
            </p>
            <SubSection title="What Can Be Configured" />
            <GuideTable
              headers={['Setting', 'What It Controls']}
              rows={[
                ['Archive Fields', 'Which master record columns appear on the archival form for this department.'],
                ['Search Columns', 'Which columns are searchable in Search & Archive for this department.'],
                ['Custom Remarks', 'Pre-defined remark options (quick-select buttons during archival).'],
                ['Field Labels', 'Rename columns to department-friendly display names.'],
              ]}
            />
            <SubSection title="How to Configure" />
            <Steps items={[
              'Go to "Archive Config" in the sidebar.',
              'Select the Department from the dropdown.',
              'In "Archive Fields" tab: check columns to show on the archival form.',
              'In "Search Columns" tab: check columns to make searchable.',
              'In "Remarks" tab: add pre-defined quick-select remarks.',
              'Click "Save Configuration" — changes take effect immediately.',
            ]} />
            <Callout type="warning">
              Config changes apply to new archival operations only. Existing archived records are not
              retroactively affected.
            </Callout>
          </Section>

          {/* ── 13. Tips ────────────────────────────────────────────────────── */}
          <Section id="s-tips" icon={Lightbulb} title="13. Tips & Best Practices" iconColor="text-yellow-600">
            <SubSection title="For Archival Users" />
            <Bullets items={[
              'Always double-check the Box Number before archiving — it\'s the primary physical locator.',
              'Use Remarks to note anything unusual (e.g., "Original", "Damaged cover", "Duplicate").',
              'If unsure about a record, flag it for review rather than archiving incorrectly.',
              'Search by Voucher Number for the fastest and most precise lookup.',
              'Archive by box — select all records going into the same box at once for efficiency.',
            ]} />
            <SubSection title="For Controller Admins" />
            <Bullets items={[
              'Lock master batches immediately after verifying the upload — prevents accidental deletion.',
              'Run the Pending Archival Report weekly to track the backlog.',
              'Use the Employee Performance Report monthly to balance workloads.',
              'Export the Monthly Report and share with HODs for visibility.',
            ]} />
            <SubSection title="For Super Admins" />
            <Bullets items={[
              'Set up Departments and Archive Config before onboarding archival users.',
              'Review the Audit Log weekly for unexpected activity.',
              'Keep roles as restrictive as possible — grant archive edit only when genuinely needed.',
              'Test the full workflow with a sample Excel file before rolling out to teams.',
              'Regular Excel exports of the Audit Log serve as an additional compliance backup.',
            ]} />
            <SubSection title="General Tips" />
            <Bullets items={[
              'Toast notifications (top-right) confirm every action — green = success, red = error.',
              'Use Tab to move between form fields and Enter to submit most forms.',
              'The sidebar only shows the pages your role can access.',
              'Use the browser\'s Print function (Ctrl+P) for a clean printout — sidebar and header are hidden.',
              'Sessions last 8 hours. If you are logged out unexpectedly, log back in — no data is lost.',
            ]} />
          </Section>

          {/* ── 14. FAQ ─────────────────────────────────────────────────────── */}
          <Section id="s-faq" icon={HelpCircle} title="14. Troubleshooting & FAQ" iconColor="text-gray-600">
            <FaqItem
              q="I can't log in — it says 'Invalid credentials'."
              a="Double-check your username and password (case-sensitive). If correct, your account may be Inactive. Contact your Super Admin to check your status."
            />
            <FaqItem
              q="My Excel file won't upload — what format is required?"
              a="Use .xlsx or .xls only. Row 1 must be headers. Maximum 50 MB. Avoid merged cells or complex formatting — a clean flat table works best."
            />
            <FaqItem
              q="I don't see a department in the dropdown when archiving."
              a="Your account is assigned to a specific department. You can only archive records for that department. Ask your Super Admin to update your department assignment if needed."
            />
            <FaqItem
              q="I accidentally archived the wrong records — can I undo it?"
              a="Archive entries are immutable. A Super Admin can delete the entry if needed. Flag the entry for review immediately so the Super Admin can assess it."
            />
            <FaqItem
              q="The search returns no results even though the records exist."
              a="Ensure you are searching in the correct department, and that the records are still in 'Pending' status (not already archived). Clear all filters and search again with just the voucher number."
            />
            <FaqItem
              q="The PDF/Excel export is empty."
              a="Make sure the selected date range covers the period you need. Try exporting without filters first to confirm that data exists."
            />
            <FaqItem
              q="A user says they can't see Search & Archive."
              a="This page is only visible to super_admin, controller_admin, and archival_user roles. HOD Viewers cannot access it by design."
            />
            <FaqItem
              q="How do I change a user's password?"
              a="A Super Admin can update any user's password from User Management → Edit User. Users cannot change their own passwords through the UI."
            />
            <FaqItem
              q="My session expired — how long does a session last?"
              a="Sessions are JWT-based and last 8 hours. After expiry you are redirected to the login page. Simply log in again — your data is not affected."
            />
            <FaqItem
              q="Can two users archive the same record at the same time?"
              a="The system does not prevent this explicitly, but once a record is archived it is removed from search results. Coordinate with your team to avoid duplication on large import batches."
            />
          </Section>

          {/* ── Footer CTA ──────────────────────────────────────────────────── */}
          <div className="card p-6 text-center mb-6"
               style={{ background: 'linear-gradient(135deg, #1e3a5f 0%, #1d4ed8 100%)' }}>
            <BookOpen size={28} className="text-white mx-auto mb-3" />
            <h3 className="text-white font-bold text-lg mb-1">Keep a copy handy</h3>
            <p className="text-blue-200 text-sm mb-4">
              Download the full guide as a formatted PDF to read offline or share with your team.
            </p>
            <button
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="inline-flex items-center gap-2 bg-white text-blue-700 font-semibold px-6 py-2.5 rounded-xl hover:bg-blue-50 transition-colors shadow disabled:opacity-60"
            >
              <Download size={17} className={downloading ? 'animate-bounce' : ''} />
              {downloading ? 'Generating PDF…' : 'Download User Guide PDF'}
            </button>
          </div>

        </div>{/* end main content */}
      </div>{/* end flex layout */}
    </div>
  )
}
