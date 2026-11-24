import { isNative } from './platform'

/**
 * Getting a finished coloring page off the device.
 *
 * A browser downloads a file. Android WebView does not, so inside the app the
 * picture is written to the app's own cache folder and handed to the system
 * share sheet - "Save to Files", Google Photos, Bluetooth, whatever the family
 * uses. No storage permissions are needed because nothing is written outside the
 * app's private folder.
 */

export type SaveOutcome = 'shared' | 'downloaded' | 'failed'

function safeName(fileName: string): string {
  return fileName.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'coloring-page'
}

export async function savePng(dataUrl: string, fileName: string, title: string): Promise<SaveOutcome> {
  const name = safeName(fileName)

  if (isNative) {
    try {
      const { Filesystem, Directory } = await import('@capacitor/filesystem')
      const { Share } = await import('@capacitor/share')
      const written = await Filesystem.writeFile({
        path: `${name}.png`,
        data: dataUrl.split(',')[1] ?? '',
        directory: Directory.Cache,
        recursive: true,
      })
      await Share.share({
        title,
        dialogTitle: 'Save or share your picture',
        url: written.uri,
      })
      return 'shared'
    } catch {
      return 'failed'
    }
  }

  try {
    const link = document.createElement('a')
    link.download = `${name}.png`
    link.href = dataUrl
    link.click()
    return 'downloaded'
  } catch {
    return 'failed'
  }
}
