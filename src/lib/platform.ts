export const isIos =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export const isStandalone =
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

/** Uygulamanın sorgusuz, tam adresi */
export const appUrl = () => new URL('./', location.href.split(/[?#]/)[0]).href

export function openFile(file: File, { inline = false } = {}) {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  if (!inline) a.download = file.name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export function canShareFile(file: File): boolean {
  try {
    return !!navigator.canShare?.({ files: [file] })
  } catch {
    return false
  }
}

/** Kullanıcı vazgeçtiyse 'iptal', paylaşım çalışmadıysa 'hata' */
export async function shareFile(file: File): Promise<'tamam' | 'iptal' | 'hata'> {
  try {
    await navigator.share({ files: [file] })
    return 'tamam'
  } catch (e) {
    return (e as Error).name === 'AbortError' ? 'iptal' : 'hata'
  }
}
