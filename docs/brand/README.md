# Course Factory brand

The logo is a gear with a graduation cap on a blue-to-violet tile (`#2f63f0` to `#7a4bea`).

| File | Use |
|---|---|
| `../logo-light.svg`, `../logo-dark.svg` | Wordmark for light and dark backgrounds (text is outlined, so no font is needed) |
| `../logo-mark.svg` | Square mark: app icon, favicon, avatar |
| `../social-preview.png` | 1280×640 image for GitHub Settings > General > Social preview |
| `concepts/` | The three concepts that were considered (C was chosen) |
| `source/` | Script that regenerates the SVGs |

## Regenerate the SVGs (Windows PowerShell)

Needs Python 3 and the Inter font (free, from https://rsms.me/inter/).

```powershell
py -m pip install fonttools
py docs\brand\source\make_logo.py docs "$env:LOCALAPPDATA\Microsoft\Windows\Fonts\Inter-ExtraBold.otf"
Copy-Item docs\logo-mark.svg landing\assets\logo-mark.svg
```

Change the font path if Inter is installed elsewhere (for example `C:\Windows\Fonts\Inter-ExtraBold.otf`).
