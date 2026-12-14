# Al-Qaswaa Marketing ERP Frontend

React + TypeScript + Vite frontend prototype based on the supplied Commercial Proposal & Project Estimation and development brief.

## Run locally
1. Install Node.js 20 or later.
2. Extract this ZIP.
3. Open a terminal in the extracted folder.
4. Run `npm install`
5. Run `npm run dev`
6. Open the local URL printed by Vite.

## Demo access
The sign-in screen accepts any email/password. Select a demo role to preview the workspace.

## Included
- Responsive ERP shell with sidebar navigation
- Dashboard overview and operational alerts
- Master data, procurement, inventory, sales, logistics, credit, expenses and user/permission screens
- Add/edit/delete demo records with browser localStorage persistence
- Search and CSV export on module tables
- Report overview pages
- Light/dark theme using centralized CSS custom properties
- Mobile field-operations interface preview
- Demo role selector

## Customers and billing
- **Customers** (Business Partners) now hold full details: contact person, mobile, email, GST number, PAN, address, city, state (auto-filled from the GST number), pincode, credit limit and outstanding. GST and PAN are format-checked and a GST number can only be used once per business.
- **Billing**: search a customer by name, GST number, mobile or city. Selecting one fills in all of their details on the invoice, and they are printed on the bill.
- **Customer not listed?** Choose *Register new customer* at the bottom of the list. It opens the customer form (name pre-filled), and saving returns to the invoice with that customer selected and the invoice items kept.
- All text sizes were increased for readability.

## Important scope notes
This is a frontend prototype using local mock data. It is not connected to a backend, centralized database, live authentication, real authorization, Android native app, live GPS, PDF/Excel export service, or production notification service. Role selection is for preview and does not provide security. The detailed business workflows and integrations in the proposal still require backend APIs and further feature-specific implementation/testing before production.