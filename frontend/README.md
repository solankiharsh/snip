# Lil UI - URL Shortener Frontend

A modern, React-based UI for the Lil URL shortener service.

## Features

- 🎨 Beautiful, modern UI with Tailwind CSS
- ✂️ Create short URLs with quirky descriptions
- 📊 Track click counts (local)
- 🎯 Multiple theme options
- 💾 Local storage persistence
- 🔗 Integration with Lil backend API

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Lil backend running on `http://localhost:8085`

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

The UI will be available at `http://localhost:3000`

### Build for Production

```bash
npm run build
```

The built files will be in the `dist` directory.

## Configuration

The API base URL can be configured via environment variable:

```bash
VITE_API_URL=http://localhost:8085 npm run dev
```

By default, it uses `http://localhost:8085`.

## Features

- **Create Short URLs**: Paste a long URL and get a short one
- **Theme Selection**: Choose from different moods (Professional, Trading, Weird, Energetic)
- **Click Tracking**: Track how many times each link is clicked (stored locally)
- **Copy to Clipboard**: One-click copy of short URLs
- **Delete Links**: Remove links you no longer need
- **Success Modal**: Beautiful modal showing your new short URL

## Project Structure

```
frontend/
├── src/
│   ├── components/      # React components
│   │   ├── ShortenerForm.tsx
│   │   ├── SnipList.tsx
│   │   └── SuccessModal.tsx
│   ├── services/        # API services
│   │   ├── apiService.ts
│   │   └── geminiService.ts
│   ├── App.tsx          # Main app component
│   ├── index.tsx        # Entry point
│   ├── types.ts         # TypeScript types
│   └── constants.ts     # Constants and icons
├── index.html
├── package.json
└── vite.config.ts
```

## API Integration

The frontend connects to the Lil backend API:

- `POST /api/new` - Create a new short URL
- `GET /api/<id>` - Get short URL info
- `DELETE /api/<id>` - Delete a short URL

## Notes

- Click tracking is stored locally in the browser
- Short URLs are also cached in localStorage
- The quirky descriptions are generated locally (mock service)

