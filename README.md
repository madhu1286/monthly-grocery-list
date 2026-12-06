# Mom's Monthly Groceries

A clean, mobile-friendly monthly grocery checklist and cost calculator ready to deploy on Vercel.

## Features
- **Monthly Lists**: Switch between months or copy last month's items into a fresh list.
- **Quantity in Weight or Count**: Specify `kg`, `g`, `L`, `ml`, `items`, `packs`, or `dozen` for each item.
- **Per-Item Cost & Live Total**: Enter the cost right next to each item as you buy it and see the total calculated automatically.
- **Bought Checkbox**: Large checkbox next to every item with a green "Bought" indicator and `To Buy` / `Bought` filters.
- **Shareable Link**: Generate a one-click link (`?share=...`) to send a pre-filled grocery list to Mom's phone.

## Run Locally
```bash
npm install
npm run dev
```

## Deploy to Vercel
1. Push this folder to a GitHub repository (or import it directly in Vercel).
2. In Vercel, click **Add New → Project** and select the repo.
   - Framework Preset: **Vite**
   - Build Command: `npm run build`
   - Output Directory: `dist`
3. Click **Deploy** — you'll get a live `https://...vercel.app` link to share with your mother.

Or deploy from the CLI:
```bash
npx vercel --prod
```
