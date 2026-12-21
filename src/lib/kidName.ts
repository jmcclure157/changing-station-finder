const KEY = 'csf.kidName.v1'
export const MAX_NAME_LENGTH = 24

export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH)
}

export function loadKidName(storage: Storage | undefined = globalThis.localStorage): string {
  try {
    return cleanName(storage?.getItem(KEY) ?? '')
  } catch {
    return ''
  }
}

export function saveKidName(name: string, storage: Storage | undefined = globalThis.localStorage): void {
  try {
    const clean = cleanName(name)
    if (clean) storage?.setItem(KEY, clean)
    else storage?.removeItem(KEY)
  } catch {
    // Storage can be unavailable (private mode); the name just won't be remembered.
  }
}
