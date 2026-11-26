<div align="center">

# 🛡️ TRUST THOMAS KULI AI ASSISTANT 

**Know which reviews to trust — before you buy, book, or subscribe.**

AI-powered review authenticity analysis, evidence-based trust scoring, cross-platform verification and intelligent shortlisting.

[![Live Demo](https://img.shields.io/badge/🚀_Live_Demo-Open_App-4f46e5?style=for-the-badge)](https://ai.studio/apps/8059ed79-0f47-4c38-8aa4-7a0f5df3fb44?fullscreenApplet=true)

![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-38bdf8?logo=tailwindcss&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-ffca28?logo=firebase&logoColor=black)
![Gemini](https://img.shields.io/badge/Google_Gemini-8e75b2?logo=googlegemini&logoColor=white)

<img src="docs/screenshots/home.png" alt="TRUSTMETER AI home screen" width="850" />

</div>

---

## 🔗 Live App

👉 **[Open TRUSTMETER AI](https://ai.studio/apps/8059ed79-0f47-4c38-8aa4-7a0f5df3fb44?fullscreenApplet=true)** (hosted on Google AI Studio)

## ✨ Why TRUSTMETER AI?

Star ratings are easy to inflate. Fake, promotional and low-effort reviews distort the picture, and the same product often scores differently on every platform. TRUSTMETER AI looks past the headline rating and produces a **trust-adjusted rating** backed by evidence, so you can see *why* a score is what it is.

When there isn't enough data, the app says so honestly instead of inventing a number.

## 🚀 Features

| | Feature | What it does |
|---|---|---|
| 🔍 | **Review authenticity scoring** | Classifies each review as *Relatively credible*, *Potentially suspicious*, *Unverified* or *Insufficient information* and weights it accordingly. |
| ⭐ | **Trust-adjusted rating** | Recalculates the rating from credibility-weighted reviews, with a confidence level (High / Medium / Low / Insufficient). |
| 💬 | **Sentiment analysis** | Positive, negative and mixed sentiment, plus **hidden complaints** buried in otherwise glowing reviews. |
| 📈 | **Historical trends** | See how ratings and trust change over 30d / 90d / 6m / 12m / all time. |
| 💰 | **Price & value** | Understand whether the price matches the verified quality. |
| 🌐 | **Cross-platform comparison** | Compare ratings and trust across platforms side by side. |
| ⚖️ | **Compare mode** | Put multiple products, places or services head to head. |
| 🎯 | **Smart shortlisting** | Rank candidates using your own weights (trust, price, sentiment, etc.). |
| 🗺️ | **Locations** | Google Maps / Places integration for restaurants, hotels, cafés and more. |
| 📂 | **Bring your own data** | Upload CSV / Excel review files, paste reviews manually, or analyze public URLs. |
| 🤖 | **AI assistant drawer** | Ask follow-up questions about any analysis. |
| 🌙 | **Dark mode & responsive UI** | Works on desktop and mobile. |
| 🔐 | **Secure by design** | Server-side secrets, SSRF-guarded URL analysis, hardened Firestore rules. |

## 🖼️ Screenshots

<table>
  <tr>
    <td align="center"><b>Result overview</b><br/><img src="docs/screenshots/result-overview.png" width="420"/></td>
    <td align="center"><b>Trust analysis</b><br/><img src="docs/screenshots/trust-analysis.png" width="420"/></td>
  </tr>
  <tr>
    <td align="center"><b>Historical trends</b><br/><img src="docs/screenshots/trends.png" width="420"/></td>
    <td align="center"><b>Compare mode</b><br/><img src="docs/screenshots/compare.png" width="420"/></td>
  </tr>
  <tr>
    <td align="center"><b>Smart shortlist</b><br/><img src="docs/screenshots/shortlist.png" width="420"/></td>
    <td align="center"><b>Dark mode</b><br/><img src="docs/screenshots/dark-mode.png" width="420"/></td>
  </tr>
</table>

<p align="center"><b>Mobile</b><br/><img src="docs/screenshots/mobile.png" width="240"/></p>

## 📊 Result View

Every analysis is organised into nine tabs:

`Overview` · `Trust Analysis` · `Review Intelligence` · `Sentiment Analysis` · `Historical Trends` · `Price & Value` · `Platform Comparison` · `Alternatives` · `Sources & Evidence`

## 🧱 Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Motion, Lucide icons
- **Backend:** Node.js + Express (`server.ts`), validated with Zod
- **AI:** Google Gemini via `@google/genai` (server-side only)
- **Maps:** Google Maps JavaScript API & Places API
- **Auth & Database:** Firebase Authentication + Firestore
- **Data import:** `read-excel-file` for Excel / CSV uploads

## 📁 Project Structure

```
├── server.ts                 # Express server + API routes (Gemini, Places, URL analysis)
├── src/
│   ├── App.tsx               # App shell and routing between views
│   ├── components/           # Home, Result, Compare, Shortlist, Workspace, Location views...
│   └── lib/
│       ├── trustEngine.ts    # Core trust-scoring & shortlisting logic
│       ├── trustEngine.test.ts
│       ├── types.ts          # Shared TypeScript types
│       ├── benchmarkEntities.ts
│       └── firebase.ts
├── firestore.rules           # Firestore security rules
├── security_spec.md          # Security specification & adversarial test cases
└── firebase-blueprint.json
```

## ⚙️ Run Locally

**Prerequisites:** Node.js 18+

```bash
# 1. Clone the repository
git clone https://github.com/Thomaskuli28/TRUSTMETER_AI.git
cd TRUSTMETER_AI

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env.local
# then fill in the keys below

# 4. Start the dev server
npm run dev
```

The app runs at **http://localhost:3000**.

### 🔑 Environment Variables

| Variable | Required | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | ✅ | Gemini AI calls (server-side only) |
| `GOOGLE_MAPS_API_KEY` | Optional | Google Places API (server-side) |
| `VITE_GOOGLE_MAPS_API_KEY` | Optional | Google Maps JS API (browser) |
| `APP_URL` | Optional | URL where the app is hosted |

> Without the optional keys the app still works — it falls back to CSV/Excel upload and manual entry.

### 📜 Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Build for production |
| `npm run preview` | Preview the production build |
| `npm run lint` | Type-check with TypeScript |

## 🔒 Security

- API keys never reach the browser (server-side only)
- User-submitted URLs are checked against SSRF (private IPs, localhost, non-HTTP schemes blocked)
- Firestore rules enforce ownership, strict schemas, immutable fields and size limits — see [`security_spec.md`](security_spec.md)

## 🤝 Contributing

Issues and pull requests are welcome. Feel free to open an issue to discuss what you'd like to change.

## 📄 License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

---

<div align="center">
Built with ❤️ using Google AI Studio
</div>
