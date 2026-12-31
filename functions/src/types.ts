export type Role = 'superAdmin' | 'globalCoordinator' | 'locationCoordinator'

export interface Claims {
  role: Role
  tenantId: string | null
  locationIds: string[]
  isAssistant: boolean
}

export interface UserDoc extends Claims {
  email: string
  displayName?: string | null
  photoURL?: string | null
  status: 'active' | 'disabled'
  createdAt: FirebaseFirestore.FieldValue | FirebaseFirestore.Timestamp
  updatedAt: FirebaseFirestore.FieldValue | FirebaseFirestore.Timestamp
  invitedBy: string | null
}

export interface PendingInvite extends Claims {
  invitedBy: string
  createdAt: FirebaseFirestore.FieldValue | FirebaseFirestore.Timestamp
}
