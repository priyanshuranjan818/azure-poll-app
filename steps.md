# 🚀 Azure Setup Steps — PollForge App

Follow these steps in order on the Azure Portal (portal.azure.com)

---

## ✅ Before You Start

- Have a Microsoft Azure account (free tier works)
- Have your project folder ready with this structure:
  ```
  azure-poll-app/
  ├── api/
  │   ├── createPoll/        ← NEW
  │   ├── getPoll/           ← NEW
  │   ├── submitVote/
  │   ├── getResults/
  │   ├── host.json
  │   └── package.json
  └── frontend/
      ├── index.html
      ├── styles.css
      └── app.js
  ```
- Go to 👉 https://portal.azure.com

---

## STEP 1 — Create a Resource Group

> A Resource Group is just a folder that holds all your Azure services together.

1. In the Azure Portal, search **"Resource Groups"** in the top search bar
2. Click **+ Create**
3. Fill in:
   - **Subscription** → your subscription
   - **Resource group name** → `poll-app-rg`
   - **Region** → `East US` (or any close to you)
4. Click **Review + Create** → then **Create**

---

## STEP 2 — Create a Storage Account

> This is where your polls and votes get saved (Azure Table Storage lives inside here).

1. Search **"Storage Accounts"** in the top search bar
2. Click **+ Create**
3. Fill in:
   - **Resource group** → `poll-app-rg`
   - **Storage account name** → `pollappstore123` *(must be unique, all lowercase)*
   - **Region** → same as above
   - **Performance** → Standard
   - **Redundancy** → LRS (Locally Redundant)
4. Click **Review + Create** → then **Create**
5. Once created, click **Go to resource**

### 📋 Copy the Connection String (you'll need it later)
1. In your Storage Account, go to **Security + networking → Access keys** (left sidebar)
2. Click **Show** next to **key1**
3. Copy the full **Connection string** value
4. Save it somewhere (Notepad, etc.) — looks like:
   ```
   DefaultEndpointsProtocol=https;AccountName=...;AccountKey=...
   ```

---

## STEP 3 — Create the Table

> This is the database table that stores both poll definitions and votes.

1. Still inside your Storage Account
2. In the left sidebar, click **Data storage → Tables**
3. Click **+ Table**
4. Table name: `votes`
5. Click **OK**

> 💡 The app automatically creates this table if it doesn't exist, so this step is optional but recommended.

---

## STEP 4 — Create the Function App

> This runs your backend API — 4 functions: createPoll, getPoll, submitVote, getResults.

1. Search **"Function App"** in the top search bar
2. Click **+ Create**
3. Fill in:
   - **Resource group** → `poll-app-rg`
   - **Function App name** → `poll-app-api-123` *(must be unique)*
   - **Runtime stack** → `Node.js`
   - **Version** → `18 LTS`
   - **Region** → same as above
   - **Operating System** → Windows
   - **Plan type** → Consumption (Serverless)
4. Click **Review + Create** → then **Create**
5. Once created, click **Go to resource**

### ⚙️ Add Environment Variables
1. In your Function App, go to **Settings → Environment variables** (left sidebar)
2. Click **+ Add** and add these two:

   | Name | Value |
   |---|---|
   | `STORAGE_CONNECTION_STRING` | *(paste the connection string from Step 2)* |
   | `TABLE_NAME` | `votes` |

3. Click **Apply** → then **Confirm**

### 📦 Install Dependencies (Kudu)
> The API uses `@azure/data-tables` and `uuid` — you need to install them on Azure.

1. In your Function App, go to **Development Tools → Advanced Tools** (left sidebar)
2. Click **Go →** (opens Kudu)
3. In Kudu, click **Debug console → CMD**
4. Navigate to: `site/wwwroot`
5. Drag and drop your entire `api/` folder contents (all 4 function folders + `host.json` + `package.json`)
6. Then in the CMD console, run:
   ```
   npm install
   ```

### ✅ Verify Functions Are Listed
1. Back in your Function App, go to **Functions** in the left sidebar
2. You should see all **4 functions** listed:
   - `createPoll` ✅
   - `getPoll` ✅
   - `submitVote` ✅
   - `getResults` ✅

---

## STEP 5 — Create the Static Web App

> This hosts your frontend (the poll creator + voter UI).

1. Search **"Static Web Apps"** in the top search bar
2. Click **+ Create**
3. Fill in:
   - **Resource group** → `poll-app-rg`
   - **Name** → `poll-app-frontend`
   - **Plan type** → Free
   - **Region** → same as above
   - **Source** → Other *(since we're uploading manually)*
4. Click **Review + Create** → then **Create**
5. Once created, click **Go to resource**

### 📤 Upload the Frontend Code

> 💡 **Easiest way (GitHub auto-deploy):**
> 1. Put your `frontend/` folder in a GitHub repository
> 2. When creating the Static Web App, choose **GitHub** as the source
> 3. Select your repo and branch
> 4. Set **App location** → `/frontend`
> 5. Azure will auto-deploy on every push!

---

## STEP 6 — Link Frontend to Your Functions API

> This routes all `/api/...` calls from the frontend to your Azure Functions.

1. In your Static Web App, go to **Settings → APIs** (left sidebar)
2. Click **Link** and select your Function App (`poll-app-api-123`)
3. This makes `/api/createPoll`, `/api/getPoll`, `/api/submitVote`, and `/api/getResults` work automatically ✅

---

## STEP 7 — Test Your App 🎉

### As the Poll Creator:
1. In your Static Web App, click **Browse** (top of the page)
2. The **PollForge** app opens — you'll see the "Build Your Poll" form
3. Enter a question and at least 2 options
4. Click **Create Poll**
5. You'll see your **live results page** with a shareable voter link
6. Copy the voter link and send it to anyone!

### As a Voter:
1. Open the voter link (looks like: `https://your-app.azurestaticapps.net/?poll=abc12345`)
2. The poll question and options appear
3. Tap/click an option to vote
4. You'll see the live results with animated bar chart

### Verify in Azure Storage:
- Go to your Storage Account → **Tables → votes**
- You should see rows for poll metadata (`rowKey: __meta__`) and individual votes ✅

---

## 📌 Summary — What You Built

```
Browser (Creator)               Browser (Voter)
      │                               │
      ▼                               ▼
Azure Static Web Apps  (hosts index.html, styles.css, app.js)
      │
      ▼
Azure Functions
  ├── createPoll   → creates poll, stores question + options
  ├── getPoll      → loads poll by ID (for voter link)
  ├── submitVote   → records a vote for a specific poll
  └── getResults   → returns vote counts for a specific poll
      │
      ▼
Azure Table Storage
  └── votes table
        ├── poll_<id> / __meta__   → poll question & options
        └── poll_<id> / <uuid>     → individual votes
```

| Service | What it does |
|---|---|
| Static Web Apps | Hosts the frontend — poll creator + voter UI |
| Azure Functions | 4 API endpoints for creating and voting on polls |
| Table Storage | Stores poll metadata and all votes, partitioned by poll ID |

---

## ❓ Common Issues

| Problem | Fix |
|---|---|
| Functions not showing up | Re-upload `api/` folder contents, check Node.js version is 18 |
| `npm install` fails in Kudu | Make sure `package.json` is in the `site/wwwroot` folder |
| Votes not saving | Double-check `STORAGE_CONNECTION_STRING` env variable is set and saved |
| Poll not found error | Make sure all 4 functions are uploaded — especially `createPoll` and `getPoll` |
| Frontend shows blank page | Check that `app.js` and `styles.css` are in the same folder as `index.html` |
| CORS error | In Function App → API → CORS → add your Static Web App URL (e.g. `https://your-app.azurestaticapps.net`) |
| Share link doesn't load poll | Confirm `getPoll` function is deployed and `?poll=<id>` is in the URL |

---

*Azure Portal: https://portal.azure.com*
