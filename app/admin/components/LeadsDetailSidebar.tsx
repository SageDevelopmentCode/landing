'use client'

import { EmailThread } from './EmailThread'
import { InlineStatusEditor } from './InlineStatusEditor'
import { LeadStatus } from '../../types/lead-status'
import { updateWaitlistLead, updateContactLead, updateCallNotes } from '../../actions/updateLeadFields'
import { deleteWaitlistLead, deleteContactLead } from '../../actions/deleteLead'
import { sendFacebookLeadEmail } from '../../actions/sendFacebookLeadEmail'
import { sendInfoSessionInviteEmail } from '../../actions/sendInfoSessionInviteEmail'
import { sendInfoSessionReminderEmail } from '../../actions/sendInfoSessionReminderEmail'
import { sendSummerUrgencyEmail } from '../../actions/sendSummerUrgencyEmail'
import { sendEnrollmentReminder3Email } from '../../actions/sendEnrollmentReminder3Email'
import { TagEditor } from './TagEditor'
import { useState, type ReactNode } from 'react'
import { useEditor, EditorContent, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Highlight from '@tiptap/extension-highlight'
import { TextStyle } from '@tiptap/extension-text-style'
import { Bold, Heading2, Heading3, Highlighter, Italic, List } from 'lucide-react'
import { useToast } from '@/app/_garden/toast'
import { TextArea, TextField } from '@/app/parent/_garden/fields'
import { Spinner, btnSageSm } from '@/app/parent/_garden/ui'
import AdminSheet, { AdminConfirm } from '../_garden/AdminSheet'
import { SendButton, SheetSection } from '../_garden/sheetParts'

type WaitlistLead = {
  id: string
  type: 'waitlist'
  parent_name: string
  email: string
  phone: string
  child_name: string
  child_age: number | null
  status: LeadStatus
  created_at: string
  notes?: string | null
  special_interests?: string | null
  call_notes?: string | null
  tags?: string[]
}

type ContactLead = {
  id: string
  type: 'contact'
  name: string
  email: string
  phone: string
  message: string
  status: LeadStatus
  created_at: string
  call_notes?: string | null
  tags?: string[]
}

type Lead = WaitlistLead | ContactLead

interface LeadsDetailSidebarProps {
  submission: Lead | null
  onClose: () => void
  onLeadUpdate?: (leadId: string, newStatus: LeadStatus) => void
  onLeadFieldsUpdate?: (updatedLead: Lead) => void
  onLeadDeleted?: (leadId: string) => void
  onTagsUpdate?: (leadId: string, newTags: string[]) => void
}

function buildDraft(sub: Lead): Record<string, string> {
  if (sub.type === 'waitlist') {
    return {
      parent_name: sub.parent_name ?? '',
      email: sub.email ?? '',
      phone: sub.phone ?? '',
      child_name: sub.child_name ?? '',
      child_age: sub.child_age != null ? String(sub.child_age) : '',
      notes: sub.notes ?? '',
      special_interests: sub.special_interests ?? '',
    }
  } else {
    return {
      name: sub.name ?? '',
      email: sub.email ?? '',
      phone: sub.phone ?? '',
      message: sub.message ?? '',
    }
  }
}

export function LeadsDetailSidebar({
  submission,
  onClose,
  onLeadUpdate,
  onLeadFieldsUpdate,
  onLeadDeleted,
  onTagsUpdate,
}: LeadsDetailSidebarProps) {
  const [currentSubmission, setCurrentSubmission] = useState<Lead | null>(submission)
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    submission ? buildDraft(submission) : {}
  )
  const [isDirty, setIsDirty] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [callNotesSaving, setCallNotesSaving] = useState(false)
  const [callNotesSaved, setCallNotesSaved] = useState(false)
  const [callNotesDirty, setCallNotesDirty] = useState(false)
  const [showUnsavedWarning, setShowUnsavedWarning] = useState(false)
  const [fbEmailSending, setFbEmailSending] = useState(false)
  const [fbEmailSent, setFbEmailSent] = useState(false)
  const [fbEmailError, setFbEmailError] = useState<string | null>(null)
  const [infoEmailSending, setInfoEmailSending] = useState(false)
  const [infoEmailSent, setInfoEmailSent] = useState(false)
  const [infoEmailError, setInfoEmailError] = useState<string | null>(null)
  const [reminderSending, setReminderSending] = useState(false)
  const [reminderSent, setReminderSent] = useState(false)
  const [reminderError, setReminderError] = useState<string | null>(null)
  const [urgencySending, setUrgencySending] = useState(false)
  const [urgencySent, setUrgencySent] = useState(false)
  const [urgencyError, setUrgencyError] = useState<string | null>(null)
  const [enrollReminder3Sending, setEnrollReminder3Sending] = useState(false)
  const [enrollReminder3Sent, setEnrollReminder3Sent] = useState(false)
  const [enrollReminder3Error, setEnrollReminder3Error] = useState<string | null>(null)
  const toast = useToast()

  const callNotesEditor = useEditor({
    extensions: [StarterKit, Highlight, TextStyle],
    immediatelyRender: false,
    content: submission?.call_notes ?? '',
    editorProps: {
      attributes: {
        class: 'outline-none text-[15px] font-semibold text-[var(--sf-ink)] leading-relaxed min-h-[320px] lg:min-h-[55vh]',
        'aria-label': 'Call notes',
        'aria-multiline': 'true',
        role: 'textbox',
          'data-placeholder': 'Paste your call notes here…',
      },
    },
    onUpdate: () => {
      setCallNotesDirty(true)
    },
  })

  // Reset draft when a different lead is selected via key on parent component

  if (!currentSubmission) return null

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const isWaitlist = currentSubmission.type === 'waitlist'
  const isContact = currentSubmission.type === 'contact'
  const leadName =
    (isWaitlist ? (currentSubmission as WaitlistLead).parent_name : (currentSubmission as ContactLead).name) || 'this lead'

  const emailToast = (label: string, error?: string) =>
    error
      ? toast.show({ tone: 'error', title: `Couldn't send · ${leadName}`, message: error })
      : toast.show({ tone: 'success', title: `${label} sent · ${leadName}`, message: currentSubmission.email })

  const handleStatusUpdate = (newStatus: LeadStatus) => {
    setCurrentSubmission({ ...currentSubmission, status: newStatus })
    if (onLeadUpdate) {
      onLeadUpdate(currentSubmission.id, newStatus)
    }
  }

  const updateDraft = (key: string, value: string) => {
    const newDraft = { ...draft, [key]: value }
    setDraft(newDraft)

    // Compare against current saved state
    const baseline = buildDraft(currentSubmission)
    const dirty = Object.keys(baseline).some(
      (k) => newDraft[k] !== (baseline as Record<string, string>)[k]
    )
    setIsDirty(dirty)
    setSaveError(null)
    setSaveSuccess(false)
  }

  const handleSave = async () => {
    if (!isDirty || isSaving) return
    setIsSaving(true)
    setSaveError(null)

    let result
    let updatedLead: Lead

    if (isWaitlist && currentSubmission.type === 'waitlist') {
      result = await updateWaitlistLead(currentSubmission.id, {
        parent_name: draft.parent_name,
        email: draft.email,
        phone: draft.phone,
        child_name: draft.child_name,
        child_age: draft.child_age !== '' ? Number(draft.child_age) : null,
        notes: draft.notes || null,
        special_interests: draft.special_interests || null,
      })
      updatedLead = {
        ...currentSubmission,
        parent_name: draft.parent_name,
        email: draft.email,
        phone: draft.phone,
        child_name: draft.child_name,
        child_age: draft.child_age !== '' ? Number(draft.child_age) : null,
        notes: draft.notes || null,
        special_interests: draft.special_interests || null,
      }
    } else if (isContact && currentSubmission.type === 'contact') {
      result = await updateContactLead(currentSubmission.id, {
        name: draft.name,
        email: draft.email,
        phone: draft.phone,
        message: draft.message,
      })
      updatedLead = {
        ...currentSubmission,
        name: draft.name,
        email: draft.email,
        phone: draft.phone,
        message: draft.message,
      }
    } else {
      setIsSaving(false)
      return
    }

    setIsSaving(false)

    if (result.success) {
      setCurrentSubmission(updatedLead)
      setIsDirty(false)
      setSaveSuccess(true)
      setTimeout(() => setSaveSuccess(false), 2000)
      if (onLeadFieldsUpdate) onLeadFieldsUpdate(updatedLead)
      toast.show({ tone: 'success', title: `Changes saved · ${leadName}` })
    } else {
      setSaveError(result.error ?? 'Failed to save changes')
      toast.show({
        tone: 'error',
        title: "Couldn't save changes",
        message: result.error ?? 'Failed to save changes',
        action: { label: 'Try again', onClick: () => void handleSave() },
      })
    }
  }

  const handleDelete = async () => {
    if (!currentSubmission || isDeleting) return
    setIsDeleting(true)
    setDeleteError(null)

    const result = isWaitlist
      ? await deleteWaitlistLead(currentSubmission.id)
      : await deleteContactLead(currentSubmission.id)

    setIsDeleting(false)

    if (result.success) {
      setShowDeleteConfirm(false)
      toast.show({ tone: 'success', title: `Lead deleted · ${leadName}` })
      if (onLeadDeleted) onLeadDeleted(currentSubmission.id)
      onClose()
    } else {
      setDeleteError(result.error ?? 'Failed to delete lead')
    }
  }

  const handleCallNotesSave = async () => {
    if (!currentSubmission || callNotesSaving || !callNotesEditor) return
    setCallNotesSaving(true)
    const html = callNotesEditor.getHTML()
    const result = await updateCallNotes(currentSubmission.id, currentSubmission.type, html === '<p></p>' ? null : html)
    setCallNotesSaving(false)
    if (result.success) {
      const savedHtml = html === '<p></p>' ? null : html
      setCurrentSubmission({ ...currentSubmission, call_notes: savedHtml })
      if (onLeadFieldsUpdate) onLeadFieldsUpdate({ ...currentSubmission, call_notes: savedHtml })
      setCallNotesDirty(false)
      setCallNotesSaved(true)
      setTimeout(() => setCallNotesSaved(false), 2000)
      toast.show({ tone: 'success', title: `Call notes saved · ${leadName}` })
    } else {
      toast.show({
        tone: 'error',
        title: "Couldn't save call notes",
        message: result.error ?? 'Please try again.',
        action: { label: 'Try again', onClick: () => void handleCallNotesSave() },
      })
    }
  }

  const handleSendFacebookLeadEmail = async () => {
    if (fbEmailSending) return
    setFbEmailSending(true)
    setFbEmailError(null)
    const name = isWaitlist ? (currentSubmission as WaitlistLead).parent_name : (currentSubmission as ContactLead).name
    const result = await sendFacebookLeadEmail({ name, email: currentSubmission.email })
    setFbEmailSending(false)
    if (result.success) {
      setFbEmailSent(true)
      emailToast('Facebook lead email')
      setTimeout(() => setFbEmailSent(false), 3000)
    } else {
      setFbEmailError(result.error ?? 'Failed to send email')
      emailToast('Facebook lead email', result.error ?? 'Failed to send email')
    }
  }

  const handleSendInfoSessionEmail = async () => {
    if (infoEmailSending) return
    setInfoEmailSending(true)
    setInfoEmailError(null)
    const name = isWaitlist ? (currentSubmission as WaitlistLead).parent_name : (currentSubmission as ContactLead).name
    const result = await sendInfoSessionInviteEmail({ name, email: currentSubmission.email })
    setInfoEmailSending(false)
    if (result.success) {
      setInfoEmailSent(true)
      emailToast('Info session invite')
      setTimeout(() => setInfoEmailSent(false), 3000)
    } else {
      setInfoEmailError(result.error ?? 'Failed to send email')
      emailToast('Info session invite', result.error ?? 'Failed to send email')
    }
  }

  const handleSendReminderEmail = async () => {
    if (reminderSending || reminderSent) return
    setReminderSending(true)
    setReminderError(null)
    const firstName = isWaitlist ? (currentSubmission as WaitlistLead).parent_name.split(' ')[0] : (currentSubmission as ContactLead).name.split(' ')[0]
    const result = await sendInfoSessionReminderEmail({ firstName, email: currentSubmission.email })
    setReminderSending(false)
    if (result.success) {
      setReminderSent(true)
      emailToast('Info session reminder')
      setTimeout(() => setReminderSent(false), 3000)
    } else {
      setReminderError(result.error ?? 'Failed to send email')
      emailToast('Info session reminder', result.error ?? 'Failed to send email')
    }
  }

  const handleSendUrgencyEmail = async () => {
    if (urgencySending || urgencySent) return
    setUrgencySending(true)
    setUrgencyError(null)
    const name = isWaitlist ? (currentSubmission as WaitlistLead).parent_name : (currentSubmission as ContactLead).name
    const result = await sendSummerUrgencyEmail({
      parentName: name,
      email: currentSubmission.email,
      spotsRemaining: 4,
      deadlineDate: 'May 15, 2026',
    })
    setUrgencySending(false)
    if (result.success) {
      setUrgencySent(true)
      emailToast('Summer urgency email')
      setTimeout(() => setUrgencySent(false), 3000)
    } else {
      setUrgencyError(result.error ?? 'Failed to send email')
      emailToast('Summer urgency email', result.error ?? 'Failed to send email')
    }
  }

  const handleSendEnrollReminder3Email = async () => {
    if (enrollReminder3Sending || enrollReminder3Sent || !isWaitlist) return
    setEnrollReminder3Sending(true)
    setEnrollReminder3Error(null)
    const sub = currentSubmission as WaitlistLead
    const result = await sendEnrollmentReminder3Email({
      g1FullName: sub.parent_name,
      childLegalName: sub.child_name,
      program: null,
      email: sub.email,
    })
    setEnrollReminder3Sending(false)
    if (result.success) {
      setEnrollReminder3Sent(true)
      emailToast('Enrollment reminder 3')
      setTimeout(() => setEnrollReminder3Sent(false), 3000)
    } else {
      setEnrollReminder3Error(result.error ?? 'Failed to send email')
      emailToast('Enrollment reminder 3', result.error ?? 'Failed to send email')
    }
  }

  const handleClose = () => {
    if (callNotesDirty) {
      setShowUnsavedWarning(true)
    } else {
      onClose()
    }
  }

  const footer = (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setShowDeleteConfirm(true)}
          className="min-h-11 rounded-full px-4 text-sm font-extrabold text-[var(--sf-coral-deep)] transition hover:bg-[var(--sf-coral)]/15 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
        >
          Delete Lead
        </button>
        <button
          type="button"
          disabled={!isDirty || isSaving}
          onClick={handleSave}
          aria-busy={isSaving || undefined}
          className={`${btnSageSm} min-h-12 flex-1`}
        >
          {isSaving ? <Spinner /> : null}
          {isSaving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
      <p className="min-h-4 text-center text-xs font-bold" aria-live="polite">
        {saveError ? <span className="text-[var(--sf-coral-deep)]">{saveError}</span> : null}
        {saveSuccess ? <span className="text-[var(--sf-sage-deep)]">Changes saved</span> : null}
        {!saveError && !saveSuccess && isDirty ? <span className="text-[var(--sf-soft)]">Unsaved changes</span> : null}
      </p>
    </div>
  )

  const callNotes = (
    <div className="flex flex-col overflow-hidden rounded-[24px] bg-white ring-1 ring-[var(--sf-ink)]/[0.06]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sf-ink)]/[0.06] px-3 py-2">
        <NotesToolbar editor={callNotesEditor} />
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs font-bold text-[var(--sf-soft)]" aria-live="polite">
            {callNotesSaving ? 'Saving…' : callNotesSaved ? 'Saved' : callNotesDirty ? 'Unsaved' : ''}
          </span>
          <button
            type="button"
            onClick={handleCallNotesSave}
            disabled={!callNotesDirty || callNotesSaving}
            aria-busy={callNotesSaving || undefined}
            className={btnSageSm}
          >
            {callNotesSaving ? <Spinner /> : null}
            {callNotesSaving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
      <div className="px-5 py-4">
        <style>{`
          .call-notes-editor h2 { font-size: 1.25rem; font-weight: 800; margin-bottom: 0.5rem; }
          .call-notes-editor h3 { font-size: 1.05rem; font-weight: 800; margin-bottom: 0.25rem; }
          .call-notes-editor strong { font-weight: 800; }
          .call-notes-editor em { font-style: italic; }
          .call-notes-editor mark { background-color: var(--sf-butter); border-radius: 4px; padding: 0 2px; }
          .call-notes-editor p { margin-bottom: 0.5rem; }
          .call-notes-editor p:last-child { margin-bottom: 0; }
          .call-notes-editor p.is-editor-empty:first-child::before { content: attr(data-placeholder); color: color-mix(in srgb, var(--sf-soft) 55%, transparent); pointer-events: none; float: left; height: 0; }
          .call-notes-editor ul { list-style-type: disc; padding-left: 1.25rem; margin-bottom: 0.5rem; }
          .call-notes-editor ul li { margin-bottom: 0.125rem; }
        `}</style>
        <EditorContent editor={callNotesEditor} className="call-notes-editor" />
      </div>
    </div>
  )

  return (
    <>
      <AdminSheet
        isOpen={true}
        onClose={handleClose}
        title={isWaitlist ? 'Waitlist Submission Details' : 'Contact Submission Details'}
        icon={isWaitlist ? '🌱' : '✉️'}
        note={leadName}
        footer={footer}
        aside={{
          label: 'Call Notes',
          icon: '📞',
          content: callNotes,
          attention: callNotesDirty,
          attentionLabel: 'unsaved changes',
        }}
      >
        <SheetSection title="Current Status">
          <div>
            <InlineStatusEditor
              status={currentSubmission.status}
              leadId={currentSubmission.id}
              leadType={currentSubmission.type}
              onStatusChange={(_, newStatus) => handleStatusUpdate(newStatus)}
              leadName={leadName}
              size="lg"
            />
          </div>
        </SheetSection>

        <SheetSection title="Tags">
          <TagEditor
            tags={currentSubmission.tags ?? []}
            leadId={currentSubmission.id}
            leadType={currentSubmission.type}
            leadName={leadName}
            onTagsChange={(leadId, newTags) => {
              setCurrentSubmission({ ...currentSubmission, tags: newTags })
              if (onTagsUpdate) onTagsUpdate(leadId, newTags)
            }}
          />
        </SheetSection>

        <SheetSection title={isWaitlist ? 'Parent Information' : 'Contact Information'}>
          <TextField
            label="Name"
            value={isWaitlist ? draft.parent_name : draft.name}
            onChange={(v) => updateDraft(isWaitlist ? 'parent_name' : 'name', v)}
            autoComplete="off"
          />
          <TextField
            label="Email"
            type="email"
            value={draft.email}
            onChange={(v) => updateDraft('email', v)}
            autoComplete="off"
          />
          <TextField label="Phone" type="tel" value={draft.phone} onChange={(v) => updateDraft('phone', v)} autoComplete="off" />
        </SheetSection>

        {isWaitlist && (
          <SheetSection title="Child Information">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_7rem]">
              <TextField label="Child Name" value={draft.child_name} onChange={(v) => updateDraft('child_name', v)} autoComplete="off" />
              <TextField
                label="Age"
                type="number"
                inputMode="numeric"
                value={draft.child_age}
                onChange={(v) => updateDraft('child_age', v)}
              />
            </div>
            <TextArea
              label="Special Interests"
              value={draft.special_interests}
              onChange={(v) => updateDraft('special_interests', v)}
            />
          </SheetSection>
        )}

        {isContact && (
          <SheetSection title="Message">
            <TextArea label={<span className="sr-only">Message</span>} rows={4} value={draft.message} onChange={(v) => updateDraft('message', v)} />
          </SheetSection>
        )}

        <SheetSection title="Outreach">
          <div className="grid grid-cols-1 gap-2">
            <SendButton
              label="Send Facebook Lead Email"
              sending={fbEmailSending}
              sent={fbEmailSent}
              error={fbEmailError}
              onClick={handleSendFacebookLeadEmail}
            />
            <SendButton
              label="Send Info Session Invite"
              sending={infoEmailSending}
              sent={infoEmailSent}
              error={infoEmailError}
              onClick={handleSendInfoSessionEmail}
            />
            <SendButton
              label="Send Info Session Reminder"
              sending={reminderSending}
              sent={reminderSent}
              error={reminderError}
              onClick={handleSendReminderEmail}
            />
            <SendButton
              label="Send Summer Urgency Email"
              sending={urgencySending}
              sent={urgencySent}
              error={urgencyError}
              onClick={handleSendUrgencyEmail}
            />
            {isWaitlist && (
              <SendButton
                label="Send Enrollment Reminder 3"
                sending={enrollReminder3Sending}
                sent={enrollReminder3Sent}
                error={enrollReminder3Error}
                onClick={handleSendEnrollReminder3Email}
              />
            )}
          </div>
        </SheetSection>

        <SheetSection title="Email History">
          <EmailThread emailAddress={currentSubmission.email} />
        </SheetSection>

        <p className="px-1 pb-2 text-xs font-bold text-[var(--sf-soft)]">
          Submitted on {formatDate(currentSubmission.created_at)}
        </p>
      </AdminSheet>

      <AdminConfirm
        open={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete}
        title="Delete this lead?"
        body={
          <>
            This lead will be hidden from the admin panel. The record is preserved and can be recovered from the database if needed.
            {deleteError ? (
              <span role="alert" className="mt-3 block font-bold text-[var(--sf-coral-deep)]">
                {deleteError}
              </span>
            ) : null}
          </>
        }
        confirmLabel="Confirm Delete"
        busyLabel="Deleting..."
        busy={isDeleting}
      />

      <AdminConfirm
        open={showUnsavedWarning}
        onClose={() => setShowUnsavedWarning(false)}
        onConfirm={() => {
          setShowUnsavedWarning(false)
          onClose()
        }}
        title="Unsaved call notes"
        body="You have unsaved changes in your call notes. Close anyway and discard them?"
        confirmLabel="Discard & Close"
        cancelLabel="Keep Editing"
      />
    </>
  )
}

/** Bold / Italic / Highlight · H2 / H3 · Bullet list for the call notes editor. */
function NotesToolbar({ editor }: { editor: Editor | null }) {
  const tool = (label: string, icon: ReactNode, active: boolean, run: () => void) => (
    <button
      key={label}
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onMouseDown={(e) => {
        e.preventDefault()
        run()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          run()
        }
      }}
      className={`flex h-9 w-9 items-center justify-center rounded-full transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer ${
        active ? 'bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]' : 'text-[var(--sf-soft)] hover:bg-[var(--sf-ink)]/[0.05] hover:text-[var(--sf-ink)]'
      }`}
    >
      {icon}
    </button>
  )
  const c = () => editor?.chain().focus()
  const i = 'h-4 w-4'
  return (
    <div role="toolbar" aria-label="Formatting" className="flex items-center gap-0.5">
      {tool('Bold', <Bold className={i} aria-hidden="true" />, !!editor?.isActive('bold'), () => c()?.toggleBold().run())}
      {tool('Italic', <Italic className={i} aria-hidden="true" />, !!editor?.isActive('italic'), () => c()?.toggleItalic().run())}
      {tool('Highlight', <Highlighter className={i} aria-hidden="true" />, !!editor?.isActive('highlight'), () => c()?.toggleHighlight().run())}
      <span className="mx-1 h-4 w-px bg-[var(--sf-ink)]/10" aria-hidden="true" />
      {tool('Heading', <Heading2 className={i} aria-hidden="true" />, !!editor?.isActive('heading', { level: 2 }), () => c()?.toggleHeading({ level: 2 }).run())}
      {tool('Subheading', <Heading3 className={i} aria-hidden="true" />, !!editor?.isActive('heading', { level: 3 }), () => c()?.toggleHeading({ level: 3 }).run())}
      <span className="mx-1 h-4 w-px bg-[var(--sf-ink)]/10" aria-hidden="true" />
      {tool('Bullet list', <List className={i} aria-hidden="true" />, !!editor?.isActive('bulletList'), () => c()?.toggleBulletList().run())}
    </div>
  )
}
