'use server'

import { createServerSupabaseClient, createAdminClient } from '@/app/lib/supabase-server'
import { sendDiscordNotification, createErrorEmbed } from '@/app/lib/discord'
import { CONTRACT_12_ID, isRetiredSection } from '@/app/types/enrollment-signatures'
import { assertStudentBelongsToParent, resolveActingParentId } from '@/app/lib/parent-access'

export async function saveEnrollmentSignature({
  studentId,
  contractId,
  sectionId,
  printedName,
  signature,
  response,
}: {
  studentId: string
  contractId: number
  sectionId: number
  printedName: string
  signature: string
  /** Answer to the form's question, saved with the signature. */
  response?: string
}) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  if (!studentId?.trim()) return { error: 'Missing student ID' }
  // Callers can send any type, and the database would turn "2" into 2, so check before comparing IDs.
  if (!Number.isInteger(contractId) || !Number.isInteger(sectionId)) return { error: 'Invalid form section' }
  if (isRetiredSection(contractId, sectionId)) {
    return { error: 'This form has been updated. Please refresh the page and sign the current version.' }
  }
  if (!printedName?.trim()) return { error: 'Printed name is required' }
  if (!signature?.trim()) return { error: 'Signature is required' }
  const answer = response?.trim().slice(0, 2000)
  // The Risky Play form can't be signed without the health answer ("None" counts).
  if (contractId === CONTRACT_12_ID && sectionId === 1 && !answer) {
    return { error: 'Please list any health conditions or physical limits, or write “None”.' }
  }

  const actingParentId = await resolveActingParentId(user.id)
  const ownershipError = await assertStudentBelongsToParent(studentId, actingParentId)
  if (ownershipError.error) return { error: ownershipError.error }

  const adminClient = createAdminClient()
  const { data, error } = await adminClient
    .schema('parent_app')
    .from('enrollment_signatures')
    .upsert(
      {
        parent_id: actingParentId,
        student_id: studentId,
        contract_id: contractId,
        section_id: sectionId,
        printed_name: printedName.trim(),
        signature: signature.trim(),
        ...(answer ? { response: answer } : {}),
        signed_at: new Date().toISOString(),
      },
      { onConflict: 'parent_id,student_id,contract_id,section_id' }
    )
    .select()
    .single()

  if (error) {
    void (async () => {
      let parentName = 'N/A', childName = 'N/A'
      try {
        const [{ data: u }, { data: s }] = await Promise.all([
          adminClient.schema('admin').from('users').select('full_name').eq('id', user.id).single(),
          adminClient.schema('admin').from('students').select('child_legal_name').eq('id', studentId).single(),
        ])
        parentName = u?.full_name ?? 'N/A'
        childName = s?.child_legal_name ?? 'N/A'
      } catch {}
      await sendDiscordNotification(createErrorEmbed({
        context: 'Enrollment Signature – DB Save',
        error: error.message,
        details: { 'Parent': parentName, 'Email': user.email ?? 'N/A', 'Child': childName, 'Student ID': studentId },
      }))
    })().catch(() => {})
    return { error: error.message }
  }
  return { data }
}
