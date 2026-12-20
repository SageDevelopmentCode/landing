/** Shared by the server page and the client table. */

export interface Commitment {
  id: string;
  first_name: string | null;
  email: string | null;
  phone: string | null;
  intent: string;
  children: string[];
  program_type: string | null;
  notes: string | null;
  contact_method: string;
  created_at: string;
}

export const INTENT_LABELS: Record<string, string> = {
  yes: "Yes, we're in!",
  maybe: "Still deciding",
  no: "Just summer",
};

export const PROGRAM_LABELS: Record<string, string> = {
  homeschool_dropin: "Homeschool Drop-In",
  full_time: "Full-Time Program",
};
