import { buttonVariants } from '../../../components/ui/buttonVariants'
import { IconX } from '../../../components/icons'

const inputClass =
  'flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white'

interface GalleryEditorProps {
  value: string[]
  onChange: (next: string[]) => void
}

export function GalleryEditor({ value, onChange }: GalleryEditorProps) {
  function updateAt(index: number, url: string) {
    onChange(value.map((v, i) => (i === index ? url : v)))
  }
  function removeAt(index: number) {
    onChange(value.filter((_, i) => i !== index))
  }

  return (
    <fieldset className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      <legend className="px-1 text-sm font-medium text-slate-700 dark:text-slate-200">Photo gallery (optional)</legend>
      {value.map((url, i) => (
        <div key={i} className="flex items-center gap-2">
          <input
            value={url}
            onChange={(e) => updateAt(i, e.target.value)}
            placeholder="https://…"
            className={inputClass}
          />
          <button
            type="button"
            onClick={() => removeAt(i)}
            aria-label="Remove image"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <IconX className="h-4 w-4" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...value, ''])}
        className={buttonVariants('outline', 'sm', 'self-start')}
      >
        Add image
      </button>
    </fieldset>
  )
}
