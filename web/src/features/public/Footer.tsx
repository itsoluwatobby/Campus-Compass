import { mailtoLink, telLink } from '../../lib/contactLinks'
import type { Tenant } from './queries'

const SOCIAL_LABELS: Record<string, string> = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  x: 'X',
  youtube: 'YouTube',
}

export function Footer({ tenant }: { tenant: Tenant }) {
  const { footerConfig: footer } = tenant
  const socialEntries = Object.entries(footer.socials ?? {}).filter(([, url]) => url)

  return (
    <footer className="mt-auto border-t border-slate-200 px-6 py-10 text-sm text-slate-500 dark:border-slate-800">
      <div className="mx-auto flex max-w-3xl flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-medium text-slate-700 dark:text-slate-300">{footer.orgName || tenant.name}</p>
          {footer.address && <p>{footer.address}</p>}
          <div className="mt-1 flex flex-wrap gap-x-3">
            {footer.contactEmail && (
              <a href={mailtoLink(footer.contactEmail)} className="hover:underline">
                {footer.contactEmail}
              </a>
            )}
            {footer.contactPhone && (
              <a href={telLink(footer.contactPhone)} className="hover:underline">
                {footer.contactPhone}
              </a>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:items-end">
          {socialEntries.length > 0 && (
            <div className="flex flex-wrap gap-x-3">
              {socialEntries.map(([key, url]) => (
                <a key={key} href={url} target="_blank" rel="noreferrer" className="hover:underline">
                  {SOCIAL_LABELS[key] ?? key}
                </a>
              ))}
            </div>
          )}
          {(footer.termsUrl || footer.privacyUrl) && (
            <div className="flex flex-wrap gap-x-3">
              {footer.termsUrl && (
                <a href={footer.termsUrl} target="_blank" rel="noreferrer" className="hover:underline">
                  Terms & conditions
                </a>
              )}
              {footer.privacyUrl && (
                <a href={footer.privacyUrl} target="_blank" rel="noreferrer" className="hover:underline">
                  Privacy policy
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </footer>
  )
}
