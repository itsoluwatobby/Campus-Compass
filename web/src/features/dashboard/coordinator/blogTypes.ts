export interface Blog {
  id: string
  tenantId: string
  branchId: string | null
  slug: string
  title: string
  coverImageUrl: string | null
  body: string
  category: 'announcement' | 'sermon' | 'newsletter' | 'other'
  status: 'draft' | 'published'
}
