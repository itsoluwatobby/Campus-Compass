import { doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from '../../firebase/client'

export interface OnboardingRequestInput {
  organizationName: string
  email: string
  contactName: string
  phone: string
  message: string
}

/**
 * Keyed by (lowercased) email so a second submission from the same person overwrites their
 * existing request — via firestore.rules, which pins `status` to 'pending' on every public write
 * — instead of piling up duplicate entries for a Super Admin to sift through.
 */
export async function submitOnboardingRequest(input: OnboardingRequestInput): Promise<void> {
  const email = input.email.trim().toLowerCase()
  await setDoc(doc(db, 'onboardingRequests', email), {
    organizationName: input.organizationName.trim(),
    email,
    contactName: input.contactName.trim() || null,
    phone: input.phone.trim() || null,
    message: input.message.trim() || null,
    status: 'pending',
    submittedAt: serverTimestamp(),
  })
}
