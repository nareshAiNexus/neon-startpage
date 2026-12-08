<div align="center">

<img src="icons/icon128.png" alt="Neon Startpage Icon" width="88" height="88" />

# Neon Startpage

**A minimal, dark-themed New Tab extension for Brave and Chrome featuring icon-matched neon hover glows.**

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-7c3aed?style=for-the-badge&logo=googlechrome&logoColor=white)](manifest.json)
[![Browser](https://img.shields.io/badge/Brave_%26_Chrome-Compatible-fb542b?style=for-the-badge&logo=brave&logoColor=white)](#-installation)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-10b981?style=for-the-badge)](#-project-structure)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-3b82f6?style=for-the-badge)](LICENSE)

<br />

<img src="assets/preview-grid.png" alt="Neon Startpage New Tab Preview" width="100%" />

</div>

---

## ✨ Features

| | Feature | Description |
| :---: | :--- | :--- |
| 🎨 | **Icon-Matched Neon Glow** | Automatically extracts the dominant vibrant color from each site's favicon via `<canvas>` (with optional manual hex color overrides). |
| 📐 | **Centered 8-Per-Row Grid** | Displays up to **8 tiles per row**; overflow rows remain centered and expand symmetrically outward from the center. |
| ⚡ | **Same-Tab Navigation** | Clicking any tile opens the site directly in the current tab with zero clutter. |
| ✏️ | **Add, Edit & Delete** | Click the **`+`** tile in the grid to add sites, edit a site's name, URL, or glow color, or remove entries. |
| 🔀 | **Drag-to-Reorder** | Drag and drop tiles directly on the startpage grid or reorder rows via the grip handle inside the modal. |
| 🌐 | **Top Sites Import** | Automatically populates from your browser's Top Sites on first launch when `sites.js` is empty. |
| 🪶 | **Zero Dependencies** | Pure HTML, CSS, and vanilla ES modules — no frameworks, no bundlers, and no external network requests. |

---

## 🖼️ Showcase

<table>
  <tr>
    <td width="55%" align="center">
      <img src="assets/preview-hover.png" alt="Neon Hover Glow Effect" />
      <br />
      <sub><strong>Dynamic Neon Glow</strong> — Hovered tiles emit a matching border, inner aura, and icon drop-shadow.</sub>
    </td>
    <td width="45%" align="center">
      <img src="assets/preview-modal.png" alt="Favorite Sites Manager Modal" />
      <br />
      <sub><strong>Site Manager</strong> — Add, edit, drag-reorder, import Top Sites, or pick custom glow colors.</sub>
    </td>
  </tr>
</table>

---

## 🚀 Installation

### Brave & Chrome (Unpacked Extension)

1. **Clone** this repository:
   ```bash
   git clone https://github.com/nareshAiNexus/neon-startpage.git
   ```
2. Open your browser's extensions page:
   - **Brave:** `brave://extensions`
   - **Chrome:** `chrome://extensions`
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** and select the `neon-startpage` folder.
5. *(Recommended)* In your browser's **On startup** settings, select **Open the New Tab page** so Neon Startpage greets you every time you launch the browser.

---

## 🛠️ Usage & Customization

- **➕ Add a site:** Click the **`+`** tile at the end of the grid, enter a name and URL, leave **Auto** checked (or choose a custom glow color), and click **Add**.
- **✏️ Edit a site:** Click **`+`** to open the manager, click the **pencil** icon on any row, edit the name, URL, or color, and click **Save**.
- **🔀 Reorder sites:** Drag any tile directly on the startpage grid, or drag rows using the `⋮⋮` handle inside the modal.
- **🔄 Reset to defaults:** Click **Reset to Default** in the modal to clear `chrome.storage.local` and reload from [`sites.js`](sites.js) (or browser Top Sites if `sites.js` is empty).

### Manual Configuration (`sites.js`)

You can also define default sites and custom glow colors directly in [`sites.js`](sites.js):

```js
export const SITES = [
  { title: "LeetCode", url: "https://leetcode.com", color: "#ffa116" },
  { title: "GitHub", url: "https://github.com", color: "#c4b5fd" },
  { title: "YouTube", url: "https://youtube.com", color: "#ff2e2e" },
];
```

> **Note:** Edits saved via the in-browser modal are stored in `chrome.storage.local` and override `sites.js`. Click **Reset to Default** in the modal if you want changes in `sites.js` to take effect again.

---

## 📁 Project Structure

```text
neon-startpage/
├── assets/
│   ├── preview-grid.png      # Full startpage screenshot
│   ├── preview-hover.png     # Neon hover glow closeup
│   └── preview-modal.png     # Site manager modal preview
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── LICENSE                   # GNU General Public License v3.0
├── manifest.json             # Manifest V3 configuration
├── newtab.css                # Dark theme, 8-column centered flex grid & neon glow styles
├── newtab.html               # New Tab markup & site manager modal
├── newtab.js                 # Favicon color extraction, edit mode, drag-reorder & storage
├── README.md
└── sites.js                  # Optional static site list & color overrides
```

---

## 🔐 Permissions

| Permission | Reason |
| :--- | :--- |
| `topSites` | Reads browser Top Sites automatically on first launch or on demand. |
| `favicon` | Loads crisp local site icons via Chromium's `/_favicon/` endpoint. |
| `storage` | Persists your sites, edits, and drag-and-drop order locally (`chrome.storage.local`). |

---

## 📄 License

Distributed under the **GNU General Public License v3.0 (GPL-3.0)**. See [`LICENSE`](LICENSE) for the full license text.
