import { createAdminClient } from '@/app/lib/supabase-server'
import { AdminPage, AdminPageHeader } from '../_garden/AdminPage'
import { PayrollClient } from './PayrollClient'
import { getAllPaystubs } from '@/app/actions/paystubs'
import { getClockSessionsForDate } from '@/app/actions/timeclock'
import { centralDateKey } from '@/app/lib/central-date'

async function getTeachersWithRates() {
  const adminClient = createAdminClient()
  const { data } = await adminClient
    .schema('admin')
    .from('users')
    .select('id, full_name, email, hourly_rate, employee_code')
    .in('role', ['teacher', 'super_admin'])
    .eq('is_deleted', false)
    .order('full_name')
  return (data ?? []) as Array<{
    id: string
    full_name: string | null
    email: string
    hourly_rate: number | null
    employee_code: string | null
  }>
}

export default async function AdminPayrollPage() {
  const today = centralDateKey(new Date())
  const [paystubs, teachers, clockSessions] = await Promise.all([
    getAllPaystubs(),
    getTeachersWithRates(),
    getClockSessionsForDate(today),
  ])

  const pending  = paystubs.filter((p) => p.status === 'pending').length
  const approved = paystubs.filter((p) => p.status === 'approved').length
  const totalPaid = paystubs
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + p.gross_pay, 0)
  const totalPending = paystubs
    .filter((p) => p.status === 'pending' || p.status === 'approved')
    .reduce((sum, p) => sum + p.gross_pay, 0)
  const teachersWithPending = new Set(
    paystubs
      .filter((p) => p.status === 'pending' || p.status === 'approved')
      .map((p) => p.teacher_id)
  ).size

  const fmt = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' })

  return (
    <AdminPage width="wide">
      <div className="flex flex-col gap-6">
        <AdminPageHeader
          title="Payroll"
          subtitle={
            <>
              <span className="block">
                {paystubs.length} total &middot; {pending} pending &middot; {approved} approved
              </span>
              <span className="block">
                {fmt(totalPaid)} paid &middot; {fmt(totalPending)} awaiting &middot; {teachersWithPending} teacher{teachersWithPending !== 1 ? 's' : ''} with pending items
              </span>
            </>
          }
        />

        <PayrollClient
          paystubs={paystubs}
          teachers={teachers}
          clockSessions={clockSessions}
          clockSessionsDate={today}
        />
      </div>
    </AdminPage>
  )
}
