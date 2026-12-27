export interface Branch {
  id: string
  tenantId: string
  slug: string
  name: string
  imageUrl: string | null
  location: { lat: number; lng: number }
  address: string | null
  coordinator: { name: string; phone: string; email: string; uid: string | null }
  isPublished: boolean
}

export interface CoordinatorOption {
  uid: string
  name: string
  email: string
  phone?: string
}
