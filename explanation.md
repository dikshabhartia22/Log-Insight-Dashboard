# AI-Powered Log Insight Dashboard — Complete Project Explanation & Interview Guide

This document explains the **entire project from scratch**, in plain language, so you can confidently talk about every part of it in an interview — from what the project does, to how individual features are built, to the exact code choices made and why.

---

## 🧠 What Problem Does This Project Solve?

When you build and deploy software, your application constantly writes **log files** — text files that record everything happening inside your system. A single busy web server can generate **thousands of log lines per minute**. Things like:

```
2024-01-15 08:23:11 ERROR - Payment gateway timeout after 30000ms
2024-01-15 08:23:11 ERROR - Payment gateway timeout after 30000ms
2024-01-15 08:23:11 ERROR - Payment gateway timeout after 30000ms
... (this repeats 5,000 more times) ...
2024-01-15 08:23:18 ERROR - Database connection pool exhausted
```

When something goes wrong in production, a developer has to manually scan through **millions of lines** to figure out what broke and why. This is tedious, slow, and easy to miss critical patterns.

**This project solves that by:**
1. Letting you upload any log file (or a whole ZIP archive of logs)
2. Automatically reading and understanding the format of the file
3. Finding and grouping similar errors together (so you see "Payment gateway timeout × 5,432" instead of 5,432 individual lines)
4. Sending those error groups to an AI (Gemini or OpenAI) which reads them and tells you: *what went wrong, what impact it has, what the root cause likely is, and step-by-step how to fix it*
5. Showing everything in a clean visual dashboard with charts, metrics, and filterable cards
6. Letting you export the entire report as HTML, CSV, or XML to share with your team

---

## 🏗️ What Technologies Are Used and Why?

### Frontend (what runs in the browser)
| Technology | What it does | Why we chose it |
|---|---|---|
| **React 18** | Builds the user interface | Industry standard, component-based, great ecosystem |
| **TypeScript** | Adds types to JavaScript | Catches bugs at compile time, makes code self-documenting |
| **Vite** | Development server & build tool | Extremely fast hot-reload during development |
| **Tailwind CSS** | Styling | Write styles directly in HTML, no separate CSS files needed |
| **Framer Motion** | Animations | Smooth, production-quality animations with minimal code |
| **Recharts** | Charts and graphs | Composable SVG chart library built for React |
| **Zustand** | State management | Lightweight alternative to Redux, no boilerplate |
| **JSZip** | ZIP file extraction | Extracts ZIP archives entirely in the browser, no server needed |
| **Zod** | Data validation | Validates that AI responses match the expected shape |
| **date-fns** | Date formatting | Lightweight date utility library |

### Backend (what runs on the Node.js server)
| Technology | What it does | Why we chose it |
|---|---|---|
| **Node.js + Express** | HTTP server | Minimal, fast, JavaScript-native server |
| **TypeScript** | Type safety on the server too | Same language as frontend, consistent codebase |
| **Helmet** | Security HTTP headers | Prevents common web attacks out of the box |
| **express-rate-limit** | Rate limiting | Prevents abuse of the AI API endpoint |
| **@google/generative-ai** | Gemini SDK | Official Google SDK to talk to Gemini models |
| **openai** | OpenAI SDK | Official OpenAI SDK to talk to GPT models |
| **dotenv** | Environment variables | Loads API keys from a `.env` file safely |

---

## 🚀 How the Entire App Works — Step by Step

### Step 1: The User Uploads a Log File

The user drags and drops a file onto the `FileUploadZone` component (or clicks to browse). The component accepts:
- **Single files** — `.log`, `.txt`, `.json`, `.csv`, `.jsonl` (JSON Lines), or any text file
- **Multiple files at once** — you can select 10 log files and upload them together
- **ZIP archives** — a single `.zip` containing multiple log files

When a file is dropped, the browser's **File API** gives us a `File` object, which is essentially a reference to the file in memory. At this point, the file has **not** gone anywhere — it's sitting in the user's RAM.

### Step 2: ZIP Extraction (Entirely in the Browser)

If the user uploads a `.zip` file, we need to look inside it. We use a library called **JSZip** to do this. Here is how it works:

```
User drops archive.zip
    ↓
Browser reads the file as an ArrayBuffer (raw binary data)
    ↓
JSZip opens the binary data and lists all files inside the ZIP
    ↓
JSZip extracts each file's content as a text string
    ↓
Each extracted file is treated as an individual log file
    ↓
All of this happens in the browser — no network request, no server involved
```

**Why do this in the browser instead of sending the ZIP to a server?**
This is a deliberate **privacy-first design choice**. Log files often contain sensitive information — internal IP addresses, database names, user IDs, API endpoint paths, error messages that reveal system internals. By processing everything in the browser, the user's raw log data **never leaves their machine**. The only thing that ever goes over the network is the anonymized prompt we send to the AI — which contains error patterns, not the full log content.

### Step 3: Format Detection — Reading 25+ Different Log Types

Different software produces logs in completely different formats. For example:

**Apache Web Server (Common Log Format):**
```
203.0.113.42 - - [15/Jan/2024:08:20:01 +0000] "GET /api/products HTTP/1.1" 200 4823
```

**Spring Boot Java Application (Log4j format):**
```
2024-01-15 08:23:11,432 ERROR com.ecommerce.OrderService - Payment gateway timeout
```

**Node.js App (JSON Lines / NDJSON):**
```json
{"timestamp":"2024-01-15T08:20:00.123Z","level":"error","msg":"Failed to verify token"}
```

**Linux System Logs (Syslog RFC 3164):**
```
Jan 15 08:20:01 prod-server-01 sshd[4512]: Failed password for root from 203.0.113.200
```

These look nothing alike! Our `PatternRegistry` contains **25+ regular expressions**, one for each known format. Here is the detection process:

```
Take the first 20 lines of the file
    ↓
Run each of the 25+ regex patterns against those 20 lines
    ↓
Count how many lines each regex successfully matches
    ↓
The regex that matches the most lines "wins" — that's our detected format
    ↓
Now we know how to parse the rest of the file
```

For example, if the Apache regex matches 18 out of 20 lines and the JSON regex matches 0, we know it's an Apache log and we use the Apache parser for the rest of the file.

**What if the format is unrecognized?**
We have a fallback "Generic" parser that still tries to extract severity keywords (ERROR, WARN, INFO, FATAL) and timestamps using broad patterns. Even for completely custom log formats, the parser can still pick up most errors.

### Step 4: Parsing — Turning Raw Text into Structured Data

Once we know the format, we parse each line into a structured TypeScript object called a `ParsedLogEntry`:

```typescript
{
  id: "unique-id-123",
  timestamp: 1705315391000,   // Unix epoch milliseconds
  severity: "error",           // critical | high | medium | low | info
  message: "Payment gateway timeout after 30000ms",
  source: "com.ecommerce.OrderService",
  lineNumber: 47,
  raw: "2024-01-15 08:23:11,432 ERROR com.ecommerce.OrderService - ...",
  stackTrace: [                 // For Java/Python exceptions
    "at com.ecommerce.payment.PaymentGateway.charge(PaymentGateway.java:142)",
    "at com.ecommerce.OrderService.processPayment(OrderService.java:87)"
  ]
}
```

**How severity is determined:**
The log parser looks for severity keywords in the text. Each format has its own keywords:
- `FATAL`, `CRITICAL`, `EMERG` → `critical`
- `ERROR`, `ERR`, `SEVERE` → `high`
- `WARN`, `WARNING` → `medium`
- `INFO`, `DEBUG`, `NOTICE` → `low` / `info`

For HTTP logs (Apache/Nginx), severity is determined by the status code:
- 5xx responses (500, 503...) → `critical` or `high`
- 4xx responses (401, 403, 404...) → `medium`
- 2xx responses (200, 201...) → `info`

**How multi-line exceptions are handled:**
Java and Python errors often span multiple lines:
```
2024-01-15 08:23:11 ERROR OrderService - Payment gateway timeout
java.lang.RuntimeException: Connection refused
    at PaymentGateway.charge(PaymentGateway.java:142)
    at OrderService.processPayment(OrderService.java:87)
```

The parser detects when a new line starts with whitespace (the indented `at` lines) and knows these belong to the previous log entry. It keeps collecting them until it sees a new log entry header, then bundles the whole block together as one `ParsedLogEntry` with a `stackTrace` array.

### Step 5: Error Grouping — The Levenshtein Algorithm

Imagine you have 10,000 log lines and 8,000 of them are variations of the same error:
```
ERROR - Payment gateway timeout for orderId=ORD-98234
ERROR - Payment gateway timeout for orderId=ORD-98235
ERROR - Payment gateway timeout for orderId=ORD-98236
... (7,997 more)
```

If we show every line individually, the dashboard becomes useless. If we send all 8,000 lines to the AI, we waste tokens and money. We need to **group them**.

The trick is recognizing that these are "the same error with different values". Our grouper does this in two stages:

**Stage 1 — Template Creation:**
We strip all the "variable" parts of a message (the parts that change per-request) and replace them with placeholders:
```
"Payment gateway timeout for orderId=ORD-98234"
    ↓  (regex strips the order ID)
"Payment gateway timeout for orderId=<ID>"
```

The regex patterns we strip out:
- IP addresses → `<IP>`
- UUIDs → `<UUID>`
- Timestamps → `<DATE>`
- Large numbers → `<NUM>`
- Hex strings → `<HEX>`
- File paths → `<PATH>`
- User IDs, Order IDs, etc. → `<ID>`

**Stage 2 — Levenshtein Distance Comparison:**
After creating the template for a new log line, we compare it to all existing group templates using the **Levenshtein distance algorithm**.

Think of Levenshtein distance as "how many character-level edits do I need to make to turn string A into string B?" For example:
- `"connection refused"` vs `"connection timeout"` → edit distance of 7 (change 7 characters)
- `"database error"` vs `"database error"` → edit distance of 0 (identical)

We convert this into a **similarity percentage**:
```
similarity = 1 - (edit_distance / length_of_longer_string)
```

If similarity ≥ 72%, the new log line is added to the existing group. If no existing group matches with ≥72% similarity, a new group is created.

**Why 72%?** Through testing, this threshold was found to group genuinely similar errors together without accidentally grouping different errors. Too high (e.g., 95%) and unique errors with minor differences won't cluster. Too low (e.g., 50%) and completely different errors get merged.

**Performance optimization:** For large log files, running Levenshtein on every single line against every existing group is slow. We optimize by:
1. Capping template comparison to the first 300 characters
2. Using a flat `Uint16Array` for the dynamic programming table instead of a 2D array (avoids memory allocation overhead)
3. Only comparing against groups of the same or adjacent severity levels

### Step 6: State Management with Zustand

As the user uploads files and as parsing/grouping happens, the app needs a central place to store all this data — the list of log entries, the grouped errors, the filter settings, the metrics, etc.

We use **Zustand** for this. Think of Zustand as a global JavaScript object that any component can read from or write to, and React automatically re-renders the components when the data they care about changes.

Our store (`logStore.ts`) holds:
```typescript
{
  entries: ParsedLogEntry[],      // All parsed log lines
  errorGroups: ErrorGroup[],      // Clustered error groups
  metrics: DashboardMetrics,      // Counts for the metrics grid
  timeline: TimelinePoint[],      // Data for the chart
  filters: FilterState,           // What the user has filtered
  isAnalyzing: boolean,           // Is AI analysis running?
  uploadedFiles: UploadedFile[],  // File upload status list
}
```

**Why Zustand over Redux?**
Redux requires a lot of boilerplate (actions, reducers, selectors, dispatchers). Zustand lets you define the state and update functions in the same place, with far less code. It also supports **Immer** (a library that lets you write "mutating" code that actually produces immutable updates), making complex state updates easy to read.

**Important React performance detail:** One bug we encountered and fixed was that if a component subscribes to the entire store (`useLogStore()`), it re-renders on *every single state change*, even if the change was in a part of the store the component doesn't use. The fix was to use **targeted selectors** (`useLogStore(s => s.metrics)`) so each component only re-renders when its specific slice of data changes.

We also hit a React 18 infinite loop bug where a selector was returning a *new array reference* on every render call (`.filter()` always creates a new array). React 18 saw a "new" value every single time and kept re-rendering forever. The fix was to move the filtering into `useMemo` — React's built-in hook that only recalculates when its dependencies actually change.

### Step 7: Calling the AI — How API Calls Work

This is the core feature. When the user clicks "Analyze" on an error group, we build a prompt and send it to an AI model. Here is exactly what the prompt looks like:

```
You are an expert software engineer analyzing application logs.

Error Group Summary:
- Title: "Payment gateway timeout after 30000ms"
- Severity: critical
- Occurrences: 5,432 times
- Found in files: spring-boot-app.log, app-2024-01-15.log
- Error pattern template: "Payment gateway timeout after <NUM>ms"

Sample log lines (up to 5):
1. "2024-01-15 08:23:11 ERROR - Payment gateway timeout after 30000ms orderId=ORD-98234"
2. "2024-01-15 08:23:14 ERROR - Payment gateway timeout after 30000ms orderId=ORD-98235"
...

Respond with ONLY a JSON object in this exact format:
{
  "description": "...",
  "impact": "...",
  "severity": "critical",
  "rootCause": "...",
  "solutions": ["step 1...", "step 2...", "step 3..."],
  "provider": "gemini"
}
```

The AI reads this prompt and writes back a JSON explanation. We then:
1. Parse the JSON response
2. Validate it using **Zod** (to make sure the AI didn't hallucinate missing fields or wrong types)
3. Store it in the Zustand store attached to the error group
4. The error card component automatically re-renders to show the AI explanation

**What if the AI returns garbage or an invalid format?**
We use **exponential backoff retry**: if the response fails Zod validation, we wait 1 second and try again. If it fails again, we wait 2 seconds, then 4 seconds. We try up to 3 times. This handles both validation failures and API rate-limit errors (`429 Too Many Requests`).

---

## 🔑 API Keys — Where Do They Go and How Are They Used?

This is a crucial topic for interviews. We support **two modes** for API keys:

### Mode A — Direct Browser Mode (Default)

The user opens the Settings panel in the top-right corner and types their API key directly. The key is saved to the browser's **localStorage** — a small key-value database that every browser maintains on the user's device, separate for each website.

```
User types API key → Saved to localStorage → Used for direct calls
```

When "Analyze" is clicked:
```javascript
// In AnalysisService.ts — Direct Gemini call from the browser
const genAI = new GoogleGenerativeAI(apiKey);  // apiKey from localStorage
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
const result = await model.generateContent(prompt);
const text = result.response.text();  // The AI's answer
```

**Pros:** No server needed, completely serverless, the API key never leaves the user's device, true privacy.

**Cons:** The API key is visible in the browser's developer tools (localStorage tab). For personal use this is fine, but for a product used by many employees, you'd want Mode B.

### Mode B — Backend Proxy Mode

The API keys are stored in a `.env` file on the server:

```bash
# server/.env  (this file is in .gitignore — never pushed to GitHub!)
GEMINI_API_KEY=AIzaSy...your-key-here...
OPENAI_API_KEY=sk-...your-key-here...
```

When "Analyze" is clicked in proxy mode, the flow is:

```
Browser → POST /api/analyze (prompt only, no key) 
  → Express server
  → Server reads key from process.env.GEMINI_API_KEY
  → Server calls Gemini API with key
  → Gemini returns response to server
  → Server returns response to browser
  → Browser shows AI analysis
```

The browser never knows the API key. The Express server acts as a **secure middleman**.

**The Express server code (`server/src/index.ts`):**
```typescript
app.post('/api/analyze', async (req, res) => {
  const { provider, model, prompt } = req.body;
  
  if (provider === 'gemini') {
    const apiKey = process.env.GEMINI_API_KEY;  // From .env file
    const genAI = new GoogleGenerativeAI(apiKey);
    const genModel = genAI.getGenerativeModel({ model });
    const result = await genModel.generateContent(prompt);
    res.json({ text: result.response.text() });
  }
  // ... OpenAI case similar
});
```

---

## 🌐 How the Frontend Connects to the Backend

During development, the React app runs on port **5173** (Vite) and the Express server runs on port **3001**. Normally, a browser blocks a request from `localhost:5173` to `localhost:3001` due to **CORS** (Cross-Origin Resource Sharing) security rules.

We solve this with a **proxy** configured in `vite.config.ts`:

```typescript
export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',  // Forward to backend
        changeOrigin: true,
      }
    }
  }
})
```

So when the React app calls `fetch('/api/analyze', ...)`, Vite intercepts it and forwards it to `http://localhost:3001/api/analyze`. From the browser's perspective, it's the same server on port 5173 — no CORS issue.

In production (Docker deployment), Nginx handles the same job:
```nginx
# nginx.conf
location /api {
    proxy_pass http://server:3001;  # Docker service name "server"
}
location / {
    try_files $uri /index.html;     # React SPA fallback routing
}
```

---

## 📊 The Dashboard — How the Charts and Metrics Work

### Metrics Grid
After all files are parsed, we compute aggregate metrics:
```typescript
{
  totalEntries: 15432,    // Total log lines parsed
  totalErrors: 892,       // Lines with severity critical/high
  criticalCount: 34,      // Critical severity count
  highCount: 156,         // High severity count
  mediumCount: 702,       // Medium severity count
  filesAnalyzed: 4,       // How many files were processed
  uniquePatterns: 23,     // How many distinct error groups
}
```

The animated number counters use `requestAnimationFrame` — a browser API that runs a callback 60 times per second in sync with the screen's refresh rate — to smoothly count up from 0 to the final value over ~1.5 seconds. This is much smoother than using `setInterval`.

### Error Timeline (Recharts)
The timeline chart groups log entries into time buckets (1-minute intervals, 5-minute intervals, or 1-hour intervals) and counts how many errors of each severity occurred in each bucket. This lets you see *when* errors spiked during the day.

The Recharts `ComposedChart` combines:
- **Stacked Bar Chart** — Each bar represents a time bucket, stacked by severity (critical on top, then high, then medium)
- **Brush component** — A sliding window handle at the bottom of the chart lets you zoom into specific time ranges without filtering the underlying data

### Severity Breakdown (Donut Chart)
A simple Recharts `PieChart` with `innerRadius` set to create a donut hole. Shows what percentage of errors are critical vs. high vs. medium etc.

---

## 📤 How Exporting Works

We support three export formats:

**CSV Export:** Loops through every error group and writes a comma-separated row for each one, with columns for severity, count, files, description, etc. Uses the browser's built-in `Blob` API to create the file and a fake `<a href>` click to trigger the download.

**XML Export:** Generates a structured XML document following a schema like:
```xml
<LogAnalysisReport generated="2024-01-15T08:30:00Z">
  <ErrorGroups>
    <ErrorGroup severity="critical" count="5432">
      <Title>Payment gateway timeout</Title>
      <Analysis>
        <Description>...</Description>
        <Solutions>...</Solutions>
      </Analysis>
    </ErrorGroup>
  </ErrorGroups>
</LogAnalysisReport>
```

**HTML Export:** The most impressive format. Generates a complete, self-contained HTML file with inline CSS styling (dark theme to match the app), all error groups listed as styled cards with AI analysis included. Recipients can open this in any browser without needing the app installed.

All three formats use the browser's **Blob API** to generate a file in memory and trigger a download via a dynamically created anchor tag — no server needed for exports either.

---

## 🐳 Docker & Production Deployment

We include two `Dockerfile`s and a `docker-compose.yml` to show production deployment capability.

**`Dockerfile.client`** — Multi-stage build:
1. **Stage 1 (Builder):** Uses `node:20-alpine`, installs dependencies, runs `npm run build` to produce static HTML/CSS/JS files in the `/dist` folder
2. **Stage 2 (Serve):** Uses `nginx:alpine` (a tiny, production-grade web server), copies the `/dist` files into it, and serves them

**`server/Dockerfile`** — Single stage:
Uses `node:20-alpine`, installs deps, compiles TypeScript to JavaScript, runs the server.

**`docker-compose.yml`** — Orchestrates both:
```yaml
services:
  client:                    # Nginx serving the React build
    ports: ["5173:80"]
    depends_on: [server]
  server:                    # Express API proxy
    ports: ["3001:3001"]
    environment:
      GEMINI_API_KEY: ${GEMINI_API_KEY}   # Injected from .env at deploy time
```

---

## 🔐 Security Considerations

1. **`.gitignore` protection:** The `.env` file (which contains API keys) is listed in `.gitignore` so it is never accidentally committed to GitHub.

2. **Helmet middleware:** Sets many HTTP response headers that protect against common attacks:
   - `X-Frame-Options: DENY` — prevents clickjacking (embedding the app in an iframe)
   - `X-Content-Type-Options: nosniff` — prevents MIME type sniffing
   - `Content-Security-Policy` — controls what resources can be loaded

3. **Rate Limiting:** The `/api/analyze` endpoint allows maximum **20 requests per minute per IP address**. If someone tries to automate calls to abuse the AI API key, they will start receiving `429 Too Many Requests` responses.

4. **CORS restriction:** The server only accepts requests from the origin defined in `CLIENT_ORIGIN` environment variable, blocking random sites from using your backend as a proxy.

5. **Body size limit:** Requests to the server are capped at 1MB to prevent memory exhaustion attacks.

---

## 💬 Interview Questions & Answers

### Section 1: General & Architecture

**Q: Give me a 2-minute summary of what this project does.**
> **A:** This is a full-stack AI-powered log analysis tool. You upload log files — or a ZIP archive of them — and the app automatically detects their format, parses every line into structured data, and then groups similar errors together using a string similarity algorithm called Levenshtein distance. Once errors are grouped, you can trigger AI analysis using either Gemini or OpenAI, and the AI reads the error patterns and tells you: what the error means, what its impact is, what the likely root cause is, and step-by-step how to fix it. Everything is visualized in a dashboard with charts, filterable error cards, and key metrics. You can also export the full report as HTML, CSV, or XML. The key design principle is privacy-first — all log processing happens in the browser, so sensitive data never leaves the user's machine.

---

**Q: Why did you build this as two services (frontend + backend) instead of just a frontend?**
> **A:** You could run the entire app as a pure frontend with no backend at all — that's what Direct Mode does. The backend exists specifically to solve one problem: **API key security**. If every user has to enter their own API key in the browser, that's fine for personal use. But in a team or company setting, you don't want to distribute an API key to every developer's browser where it's visible in DevTools. The backend acts as a secure proxy — the team's API key lives in a server environment variable, and the frontend just sends the prompt with no key. This is a standard production pattern called a "BFF" (Backend for Frontend).

---

**Q: Why is all the log parsing done in the frontend/browser instead of the server?**
> **A:** Two reasons. First, privacy — log files often contain extremely sensitive data (internal infrastructure details, user activity, database contents). Processing them in the browser means they never leave the user's machine. Second, scalability — if we uploaded every log file to a server for parsing, we'd need massive server storage and compute. By doing it client-side, each user's own browser does the work, and we scale to millions of users for free.

---

**Q: What is the benefit of grouping errors before sending them to the LLM?**
> **A:** Three major benefits. First, **cost** — LLMs charge by the number of tokens (roughly words) they process. Sending 8,000 identical "payment timeout" errors to the AI costs 8,000x more tokens than sending one group with 5 sample lines. Second, **rate limits** — LLM APIs have limits on how many requests you can make per minute. Grouping 8,000 errors into 1 group means 1 API call instead of 8,000. Third, **UX** — a dashboard showing "23 distinct error patterns" is far more useful to a developer than a wall of 15,000 lines. The grouping distills signal from noise.

---

### Section 2: Frontend & React Performance

**Q: How did you handle the infinite re-render loop you mentioned in your project?**
> **A:** This was a real bug we hit and fixed. The root cause was how React 18's `useSyncExternalStore` (which Zustand uses internally) works. When you pass a selector function to a Zustand hook, React calls that selector to get a snapshot of the data. If the selector returns a *new object reference* on every call — even if the data hasn't changed — React thinks the data changed and schedules another re-render, which calls the selector again, which returns yet another new reference, creating an infinite loop. Our `selectFilteredGroups` function was doing `.filter()` which always returns a new array. The fix was two-pronged: (1) we split the Zustand subscription into individual primitive selectors (`useLogStore(s => s.errorGroups)`) so each one returns a stable reference, and (2) we moved the filtering computation into React's `useMemo` hook, which only recalculates when its declared dependencies actually change.

---

**Q: What is Zustand and why did you use it instead of Redux?**
> **A:** Zustand is a state management library for React. Think of it as a global JavaScript object that React components can read from and subscribe to. When the object changes, only the components that depend on the changed part re-render. I chose Zustand over Redux because Redux requires a lot of boilerplate — you need to define action types, action creators, reducers, and then connect everything with a Provider. Zustand lets you define your state and the functions that update it in the same place, with about 80% less code. For a project like this where the state shape is clear and there's no need for Redux's middleware ecosystem, Zustand is the right tool.

---

**Q: What is JSZip and how did you use it?**
> **A:** JSZip is a JavaScript library that can read and create ZIP archive files entirely in memory, without any server. When a user drops a `.zip` file, the browser gives us a `File` object. We call `file.arrayBuffer()` to read it as raw binary data, then pass that to JSZip which opens the archive and gives us a list of files inside. We then call `.async('string')` on each file to get its text content, and treat each extracted file exactly as if the user had uploaded it individually. The whole process runs in the browser with zero network requests, which is the privacy-preserving behavior we wanted.

---

### Section 3: Algorithms & Data Processing

**Q: Explain the Levenshtein distance algorithm you used — in simple terms.**
> **A:** Levenshtein distance answers the question: "How many single-character changes do I need to make to turn string A into string B?" The changes allowed are: insert a character, delete a character, or substitute one character for another. For example, to turn "kitten" into "sitting" takes 3 changes, so the Levenshtein distance is 3. We convert this to a similarity percentage: if the distance is 3 and the longer string is 7 characters, similarity = 1 - (3/7) = 57%. We group errors together if their similarity is ≥72%. Technically, it's implemented using dynamic programming — we build a 2D table where each cell represents the edit distance between the first N characters of string A and the first M characters of string B, filling it in row by row. We optimized this by using a flat `Uint16Array` instead of a 2D JavaScript array, which is faster because it allocates a single contiguous block of memory instead of nested objects.

---

**Q: How does the format detection heuristic work?**
> **A:** It's a voting system. We have a `PatternRegistry` — a list of 25+ named format definitions, each containing a regular expression that matches lines of that format. We take the first 20 lines of an uploaded file and run every single regex against every line, counting how many lines each format regex matches. The format whose regex matches the most lines becomes the detected format. For example, if the Apache regex matches 18/20 lines and every other regex matches 0, we detect Apache format and use the Apache parser for the rest of the file. If no format matches more than 2 lines, we fall back to the generic parser that uses broad heuristics.

---

**Q: How did you handle multi-line log entries like Java stack traces?**
> **A:** Java exceptions look like one logical event but span many lines. The key insight is that continuation lines (stack trace lines like "at com.example.Class.method(File.java:42)") always start with whitespace. The parser reads lines sequentially. When it sees a line that starts with whitespace AND the previous line was an error, it knows this is a continuation and appends it to the previous log entry's `stackTrace` array instead of creating a new entry. It keeps doing this until it sees a line that matches the main log format regex (indicating a new log entry started). At that point it finalizes the previous entry with its full stack trace and starts a new one.

---

### Section 4: Backend & Security

**Q: How is your Express server secured?**
> **A:** We applied multiple layers. Helmet middleware sets security-relevant HTTP headers that protect against common attacks like clickjacking and MIME sniffing. `express-rate-limit` restricts the `/api/analyze` endpoint to 20 requests per minute per IP address — if someone tries to hammer the endpoint to burn through our API key credits, they get blocked with a 429 status. We set the body parser limit to 1MB to prevent memory exhaustion from giant payloads. And we restrict CORS to only allow requests from the known client origin, so random websites can't use our server as a proxy.

---

**Q: How do you handle cases where the AI gives you a bad or unexpected response?**
> **A:** LLMs are non-deterministic — they can give different responses each time, and sometimes the formatting is wrong. We handle this with three layers. First, the prompt explicitly tells the AI to respond with *only* a JSON object matching an exact schema — this reduces but doesn't eliminate bad responses. Second, we use **Zod** to validate the parsed JSON response against our expected schema at runtime, checking that required fields exist and have the right types. Third, if Zod validation fails (or if we get a network error or rate limit error), we retry the request with **exponential backoff** — we wait 1 second, then 2 seconds, then 4 seconds between retries, up to a maximum of 3 attempts. This combination handles the vast majority of failure modes gracefully.

---

**Q: What is the `.env` file and why is it in `.gitignore`?**
> **A:** A `.env` file is a plain text file that lives on the server and contains environment-specific configuration, most importantly API keys and secrets. It looks like `GEMINI_API_KEY=AIzaSy...`. The Node.js `dotenv` library reads this file when the server starts and loads these values into `process.env`. We include `.env` in `.gitignore` so that if a developer commits their code to GitHub, the actual API keys are never included in the commit — only the code that reads from `process.env`. We also include a `.env.example` file in the repo that shows the structure but with placeholder values, so other developers know what to fill in.

---

**Q: How does the Vite proxy work and why do we need it?**
> **A:** During development, the React app runs on port 5173 and the Express server on port 3001. Browsers enforce a security rule called Same-Origin Policy: a webpage on `localhost:5173` is not allowed to make requests to `localhost:3001` because they have different ports (different origins). This would give us a CORS error. The Vite dev server has a built-in proxy feature — you configure it to say "any request to `/api` should be forwarded to `localhost:3001`". From the browser's perspective, the request goes to `localhost:5173/api/...` (same origin, no CORS issue), and Vite's server silently forwards it to the backend. In production, Nginx plays the same role — a single entry point that routes `/api` requests to the backend container.

---

## ⚡ Quick Start — Running the Project & Adding API Keys

### Step 1 — Run the Frontend

Open a terminal and run:

```powershell
cd "C:\Users\Devansh Ladha\log-insight-dashboard"
npm run dev
```

The React app will be available at **http://localhost:5173**

---

### Step 2 — Run the Backend

Open a **second terminal** and run:

```powershell
cd "C:\Users\Devansh Ladha\log-insight-dashboard\server"
npm run dev
```

The Express API server will be available at **http://localhost:3001**

> Both terminals need to stay open and running at the same time. The frontend and backend are two separate processes.

---

### Step 3 — Test Without an API Key (No Setup Needed)

The app works fully without any API key for everything except AI analysis. To try it:

1. Open **http://localhost:5173** in your browser
2. Drag and drop any of the sample files from the `public/samples/` folder:
   - `spring-boot-app.log` — Java/Spring Boot errors with stack traces
   - `node-microservices.jsonl` — JSON Lines format from a Node.js backend
   - `nginx-access.log` — Apache/Nginx HTTP access log
   - `linux-syslog.log` — Linux system log with security events
3. The dashboard will populate instantly — charts, metrics, and grouped error cards all appear with zero configuration.

---

### Step 4 — Adding an API Key (For AI Analysis)

**Getting a free Gemini API key:**
1. Go to [aistudio.google.com](https://aistudio.google.com)
2. Sign in with your Google account
3. Click **"Get API key"** → **"Create API key"**
4. Copy the key (starts with `AIza...`)

**Getting an OpenAI API key (paid, has free starter credits):**
1. Go to [platform.openai.com](https://platform.openai.com)
2. Sign in → click your profile → **"API keys"**
3. Click **"Create new secret key"** and copy it immediately (starts with `sk-...`)

**Adding the key to the app:**
1. Open the app at **http://localhost:5173**
2. Click the **⚙️ Settings icon** in the top-right corner
3. Choose your provider (Gemini or OpenAI)
4. Paste your API key in the input field
5. Click **Save Settings**

The key is saved to your browser's `localStorage` — it persists across page refreshes and is never sent to any server other than the AI provider directly.

---

### Optional — Backend Proxy Mode (Keeps Key on Server)

If you want the API key stored on the server instead of the browser:

1. Create a file at `server/.env`:
   ```
   GEMINI_API_KEY=AIza...your-key-here
   OPENAI_API_KEY=sk-...your-key-here
   PORT=3001
   CLIENT_ORIGIN=http://localhost:5173
   ```
2. Restart the backend server (`Ctrl+C` then `npm run dev` again)
3. In the app Settings panel, toggle **"Use Proxy"** on

Now all AI calls route through the Express server with the key injected server-side — the browser never sees the key.

