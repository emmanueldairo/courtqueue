import { useState } from "react";

const TAB_DATA = [
  { id: "architecture", label: "Architecture" },
  { id: "datamodel", label: "Data Model" },
  { id: "queueflow", label: "Queue Flow" },
];

// ─── ARCHITECTURE DIAGRAM ────────────────────────────────────────────────────
function ArchitectureDiagram() {
  const layers = [
    {
      label: "CLIENT LAYER",
      color: "#00E5A0",
      nodes: [
        { icon: "📱", title: "React Native App", sub: "QR Scan · Queue UI · Push Notifs" },
      ],
    },
    {
      label: "API GATEWAY",
      color: "#00BFFF",
      nodes: [
        { icon: "🛡️", title: "Rate Limiter", sub: "IP · Device · Phone" },
        { icon: "🔐", title: "Auth Middleware", sub: "JWT · Session Token" },
      ],
    },
    {
      label: "SERVICE LAYER",
      color: "#A78BFA",
      nodes: [
        { icon: "🎾", title: "Queue Service", sub: "Join · Leave · Expire" },
        { icon: "👤", title: "User Service", sub: "OTP · Profile · Bans" },
        { icon: "🏟️", title: "Court Service", sub: "QR · Availability" },
        { icon: "🔔", title: "Notification Service", sub: "Push · SMS" },
      ],
    },
    {
      label: "DATA LAYER",
      color: "#F97316",
      nodes: [
        { icon: "⚡", title: "Redis", sub: "Queue State · Rate Limits · Sessions" },
        { icon: "🐘", title: "PostgreSQL", sub: "Users · Courts · History · Bans" },
        { icon: "⏱️", title: "BullMQ", sub: "Expiry Jobs · Cooldown Timers" },
      ],
    },
    {
      label: "EXTERNAL SERVICES",
      color: "#FB923C",
      nodes: [
        { icon: "📩", title: "Twilio Verify", sub: "Phone OTP" },
        { icon: "🔏", title: "FingerprintJS", sub: "Device ID" },
        { icon: "🔥", title: "Firebase", sub: "Push Notifications" },
      ],
    },
  ];

  return (
    <div style={{ fontFamily: "'Courier New', monospace" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {layers.map((layer, li) => (
          <div key={li}>
            <div style={{
              fontSize: 10, letterSpacing: 3, color: layer.color,
              marginBottom: 6, fontWeight: 700
            }}>
              {layer.label}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
              {layer.nodes.map((node, ni) => (
                <div key={ni} style={{
                  border: `1px solid ${layer.color}40`,
                  background: `${layer.color}10`,
                  borderRadius: 6,
                  padding: "10px 14px",
                  minWidth: 160,
                  flex: 1,
                }}>
                  <div style={{ fontSize: 18, marginBottom: 4 }}>{node.icon}</div>
                  <div style={{ color: layer.color, fontWeight: 700, fontSize: 12 }}>{node.title}</div>
                  <div style={{ color: "#666", fontSize: 10, marginTop: 2 }}>{node.sub}</div>
                </div>
              ))}
            </div>
            {li < layers.length - 1 && (
              <div style={{ textAlign: "center", color: "#333", fontSize: 16, margin: "4px 0" }}>↕</div>
            )}
          </div>
        ))}
      </div>

      {/* Key Flows */}
      <div style={{ marginTop: 24, borderTop: "1px solid #1a1a1a", paddingTop: 16 }}>
        <div style={{ fontSize: 10, letterSpacing: 3, color: "#888", marginBottom: 10, fontWeight: 700 }}>
          KEY FLOWS
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {[
            { color: "#00E5A0", flow: "QR Scan → Rotating Token → Auth → Join Queue" },
            { color: "#00BFFF", flow: "Turn Reached → BullMQ Job → Firebase Push → Check-in Window" },
            { color: "#A78BFA", flow: "No-show → Drop Queue → Violation Log → Cooldown Ban" },
            { color: "#F97316", flow: "Device Fingerprint → Duplicate Check → Block Multi-account" },
          ].map((f, i) => (
            <div key={i} style={{
              display: "flex", alignItems: "flex-start", gap: 8,
              background: "#0d0d0d", border: `1px solid ${f.color}30`,
              borderRadius: 6, padding: "8px 12px", flex: "1 1 200px"
            }}>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: f.color, marginTop: 3, flexShrink: 0 }} />
              <span style={{ color: "#ccc", fontSize: 11, lineHeight: 1.5 }}>{f.flow}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── DATA MODEL ─────────────────────────────────────────────────────────────
function DataModel() {
  const [expanded, setExpanded] = useState("users");

  const tables = {
    users: {
      color: "#00E5A0",
      icon: "👤",
      desc: "Core user identity, tied to a verified phone number and device.",
      fields: [
        { name: "id", type: "UUID PK", note: "Primary key" },
        { name: "phone_number", type: "VARCHAR UNIQUE", note: "Verified via OTP" },
        { name: "device_fingerprint", type: "VARCHAR", note: "FingerprintJS hash" },
        { name: "display_name", type: "VARCHAR", note: "Optional nickname" },
        { name: "status", type: "ENUM", note: "active | banned | cooldown" },
        { name: "cooldown_until", type: "TIMESTAMPTZ", note: "Null if not in cooldown" },
        { name: "no_show_count", type: "INT", note: "Resets daily" },
        { name: "created_at", type: "TIMESTAMPTZ", note: "" },
      ],
      indexes: ["UNIQUE(phone_number)", "INDEX(device_fingerprint)", "INDEX(status)"],
    },
    courts: {
      color: "#00BFFF",
      icon: "🏟️",
      desc: "Physical court locations with rotating QR code state.",
      fields: [
        { name: "id", type: "UUID PK", note: "" },
        { name: "name", type: "VARCHAR", note: "e.g. Court 3 – Elmdale Park" },
        { name: "location_lat", type: "DECIMAL", note: "GPS coordinates" },
        { name: "location_lng", type: "DECIMAL", note: "GPS coordinates" },
        { name: "qr_token", type: "VARCHAR", note: "Current rotating token" },
        { name: "qr_expires_at", type: "TIMESTAMPTZ", note: "Rotates every 5 min" },
        { name: "max_queue_size", type: "INT", note: "e.g. 8 groups" },
        { name: "is_active", type: "BOOLEAN", note: "Admin can disable" },
      ],
      indexes: ["INDEX(qr_token)", "INDEX(is_active)"],
    },
    queue_entries: {
      color: "#A78BFA",
      icon: "🎾",
      desc: "Live queue state. Mirrored in Redis for speed; PostgreSQL for durability.",
      fields: [
        { name: "id", type: "UUID PK", note: "" },
        { name: "court_id", type: "UUID FK", note: "→ courts.id" },
        { name: "user_id", type: "UUID FK", note: "→ users.id" },
        { name: "position", type: "INT", note: "1 = next up" },
        { name: "party_size", type: "INT", note: "1–4 players" },
        { name: "status", type: "ENUM", note: "waiting | notified | checked_in | expired | completed" },
        { name: "joined_at", type: "TIMESTAMPTZ", note: "" },
        { name: "notified_at", type: "TIMESTAMPTZ", note: "When push was sent" },
        { name: "checkin_deadline", type: "TIMESTAMPTZ", note: "notified_at + 5 min" },
        { name: "session_token", type: "VARCHAR", note: "One-time QR scan token" },
      ],
      indexes: ["INDEX(court_id, status)", "UNIQUE(user_id, court_id) WHERE status IN ('waiting','notified')", "INDEX(checkin_deadline)"],
    },
    violations: {
      color: "#F97316",
      icon: "🚨",
      desc: "Audit log of bad actor events — no-shows, spam attempts, device duplication.",
      fields: [
        { name: "id", type: "UUID PK", note: "" },
        { name: "user_id", type: "UUID FK", note: "→ users.id" },
        { name: "court_id", type: "UUID FK", note: "→ courts.id" },
        { name: "type", type: "ENUM", note: "no_show | rate_limit | duplicate_device | invalid_qr" },
        { name: "metadata", type: "JSONB", note: "IP, device, context" },
        { name: "created_at", type: "TIMESTAMPTZ", note: "" },
      ],
      indexes: ["INDEX(user_id, created_at)", "INDEX(type)"],
    },
    sessions: {
      color: "#FB923C",
      icon: "🔐",
      desc: "Court play sessions — tracks who actually played, for history and analytics.",
      fields: [
        { name: "id", type: "UUID PK", note: "" },
        { name: "court_id", type: "UUID FK", note: "→ courts.id" },
        { name: "user_id", type: "UUID FK", note: "→ users.id" },
        { name: "started_at", type: "TIMESTAMPTZ", note: "" },
        { name: "ended_at", type: "TIMESTAMPTZ", note: "Null if still playing" },
        { name: "queue_entry_id", type: "UUID FK", note: "→ queue_entries.id" },
      ],
      indexes: ["INDEX(court_id, started_at)", "INDEX(user_id)"],
    },
  };

  return (
    <div style={{ fontFamily: "'Courier New', monospace" }}>
      {/* Table selector */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 20 }}>
        {Object.entries(tables).map(([key, t]) => (
          <button key={key} onClick={() => setExpanded(key)} style={{
            background: expanded === key ? `${t.color}20` : "transparent",
            border: `1px solid ${expanded === key ? t.color : "#222"}`,
            color: expanded === key ? t.color : "#555",
            borderRadius: 6, padding: "6px 12px", cursor: "pointer",
            fontSize: 11, fontFamily: "'Courier New', monospace", fontWeight: 700,
            letterSpacing: 1, transition: "all 0.2s"
          }}>
            {t.icon} {key.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Table detail */}
      {Object.entries(tables).map(([key, t]) => expanded === key && (
        <div key={key}>
          <div style={{ color: t.color, fontSize: 11, marginBottom: 6, letterSpacing: 2, fontWeight: 700 }}>
            TABLE: {key}
          </div>
          <div style={{ color: "#666", fontSize: 11, marginBottom: 16 }}>{t.desc}</div>

          {/* Fields */}
          <div style={{ border: `1px solid ${t.color}30`, borderRadius: 8, overflow: "hidden", marginBottom: 12 }}>
            <div style={{
              display: "grid", gridTemplateColumns: "1fr 1fr 1.5fr",
              background: `${t.color}15`, padding: "8px 14px",
              fontSize: 9, letterSpacing: 2, color: t.color, fontWeight: 700
            }}>
              <span>COLUMN</span><span>TYPE</span><span>NOTES</span>
            </div>
            {t.fields.map((f, i) => (
              <div key={i} style={{
                display: "grid", gridTemplateColumns: "1fr 1fr 1.5fr",
                padding: "9px 14px", fontSize: 11,
                borderTop: "1px solid #111",
                background: i % 2 === 0 ? "#080808" : "#0d0d0d"
              }}>
                <span style={{ color: "#fff", fontWeight: 600 }}>{f.name}</span>
                <span style={{ color: t.color, opacity: 0.8 }}>{f.type}</span>
                <span style={{ color: "#555" }}>{f.note}</span>
              </div>
            ))}
          </div>

          {/* Indexes */}
          <div style={{ fontSize: 10, letterSpacing: 2, color: "#444", marginBottom: 6, fontWeight: 700 }}>
            INDEXES
          </div>
          {t.indexes.map((idx, i) => (
            <div key={i} style={{
              background: "#0a0a0a", border: "1px solid #1a1a1a",
              borderRadius: 4, padding: "6px 12px", marginBottom: 4,
              color: "#666", fontSize: 11
            }}>
              {idx}
            </div>
          ))}

          {/* Redis note for queue_entries */}
          {key === "queue_entries" && (
            <div style={{
              marginTop: 12, background: "#A78BFA10", border: "1px solid #A78BFA30",
              borderRadius: 6, padding: "10px 14px", fontSize: 11, color: "#888"
            }}>
              <span style={{ color: "#A78BFA", fontWeight: 700 }}>Redis mirror: </span>
              Queue positions stored as a <span style={{ color: "#A78BFA" }}>Redis Sorted Set</span> keyed by{" "}
              <code style={{ background: "#1a1a1a", padding: "1px 5px", borderRadius: 3 }}>queue:{"{court_id}"}</code>.
              Score = joined_at timestamp. PostgreSQL is source of truth; Redis is the fast read layer.
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ─── QUEUE FLOW ──────────────────────────────────────────────────────────────
function QueueFlow() {
  const [activeStep, setActiveStep] = useState(null);

  const steps = [
    {
      id: 1, color: "#00E5A0", icon: "📱", title: "QR Scan",
      detail: "User opens app and scans court QR code. App validates the rotating token (5-min TTL). If expired or invalid → reject + log violation. If valid → generate a one-time session_token tied to device + phone.",
      checks: ["Token not expired", "Token matches court", "User not banned/cooldown"],
    },
    {
      id: 2, color: "#00BFFF", icon: "🔐", title: "Identity Check",
      detail: "Server checks device fingerprint + phone number. Blocks if same device has multiple accounts. Blocks if user already has an active queue slot (at any court). Blocks if user is in cooldown.",
      checks: ["1 account per device", "1 slot per user globally", "No active ban"],
    },
    {
      id: 3, color: "#A78BFA", icon: "✅", title: "Join Queue",
      detail: "Entry added to PostgreSQL (status: waiting). Position added to Redis Sorted Set with score = timestamp. User sees their position + estimated wait time. Queue size enforced (max_queue_size).",
      checks: ["Queue not full", "Court is active", "Atomic Redis + PG write"],
    },
    {
      id: 4, color: "#F59E0B", icon: "🔔", title: "Turn Notification",
      detail: "BullMQ monitors queue. When user reaches position 1, Firebase push notification fires. A 5-minute check-in window opens (checkin_deadline = now + 5min). Status → notified.",
      checks: ["Push delivered", "Deadline set in DB", "Fallback SMS if push fails"],
    },
    {
      id: 5, color: "#F97316", icon: "🎾", title: "Check-In",
      detail: "User taps 'I'm Here' in app within the window. Status → checked_in. New session record created. Court marked as occupied. Next person in queue is now position 1.",
      checks: ["Within deadline", "session_token still valid", "Court not already occupied"],
    },
    {
      id: 6, color: "#EF4444", icon: "⏰", title: "No-Show Handling",
      detail: "BullMQ job fires at checkin_deadline if status still 'notified'. User is dropped (status → expired). Violation logged. no_show_count incremented. If ≥ 2 no-shows in 24h → 30-min cooldown. Queue shifts up.",
      checks: ["Violation recorded", "Cooldown applied if threshold hit", "Queue re-ordered"],
    },
    {
      id: 7, color: "#10B981", icon: "🏁", title: "Session End",
      detail: "User taps 'Done Playing' or session auto-expires after max time. Session record closed (ended_at = now). Court marked available. Next in queue notified. no_show_count partially reset.",
      checks: ["Court freed", "Next user notified", "Session duration logged"],
    },
  ];

  return (
    <div style={{ fontFamily: "'Courier New', monospace" }}>
      <div style={{ position: "relative" }}>
        {/* Vertical line */}
        <div style={{
          position: "absolute", left: 19, top: 20, bottom: 20,
          width: 1, background: "linear-gradient(to bottom, #00E5A0, #EF4444, #10B981)",
          opacity: 0.3
        }} />

        {steps.map((step) => (
          <div key={step.id} style={{ display: "flex", gap: 16, marginBottom: 12, cursor: "pointer" }}
            onClick={() => setActiveStep(activeStep === step.id ? null : step.id)}>
            {/* Dot */}
            <div style={{
              width: 38, height: 38, borderRadius: "50%", flexShrink: 0,
              background: `${step.color}20`, border: `2px solid ${step.color}`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 16, transition: "all 0.2s",
              boxShadow: activeStep === step.id ? `0 0 12px ${step.color}60` : "none",
              zIndex: 1, position: "relative", background: "#0d0d0d",
            }}>
              {step.icon}
            </div>

            {/* Content */}
            <div style={{ flex: 1 }}>
              <div style={{
                display: "flex", alignItems: "center", gap: 10,
                background: activeStep === step.id ? `${step.color}12` : "#0d0d0d",
                border: `1px solid ${activeStep === step.id ? step.color : "#1a1a1a"}`,
                borderRadius: 8, padding: "10px 14px", transition: "all 0.2s"
              }}>
                <span style={{ color: step.color, fontWeight: 700, fontSize: 12 }}>
                  {String(step.id).padStart(2, "0")}. {step.title}
                </span>
                <span style={{ marginLeft: "auto", color: "#333", fontSize: 12 }}>
                  {activeStep === step.id ? "▲" : "▼"}
                </span>
              </div>

              {activeStep === step.id && (
                <div style={{
                  background: "#080808", border: `1px solid ${step.color}30`,
                  borderTop: "none", borderRadius: "0 0 8px 8px",
                  padding: "12px 14px"
                }}>
                  <p style={{ color: "#aaa", fontSize: 11, lineHeight: 1.7, marginBottom: 12 }}>
                    {step.detail}
                  </p>
                  <div style={{ fontSize: 9, letterSpacing: 2, color: step.color, marginBottom: 6, fontWeight: 700 }}>
                    VALIDATIONS
                  </div>
                  {step.checks.map((c, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <span style={{ color: step.color, fontSize: 10 }}>✓</span>
                      <span style={{ color: "#666", fontSize: 11 }}>{c}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Redis data structure callout */}
      <div style={{
        marginTop: 16, background: "#0a0a0a", border: "1px solid #1a1a1a",
        borderRadius: 8, padding: 16
      }}>
        <div style={{ fontSize: 9, letterSpacing: 2, color: "#888", marginBottom: 10, fontWeight: 700 }}>
          REDIS QUEUE STRUCTURE
        </div>
        <pre style={{ color: "#00E5A0", fontSize: 11, margin: 0, lineHeight: 1.8, overflowX: "auto" }}>{`# Sorted Set — score = joined_at (unix ms)
ZADD queue:court_uuid 1717600000000 user_uuid_1
ZADD queue:court_uuid 1717600120000 user_uuid_2

# Rate limiting — sliding window
INCR rate:phone:+16135550123
EXPIRE rate:phone:+16135550123 60

# Session token — one-time use
SET session_token:abc123 user_uuid EX 300

# Cooldown
SET cooldown:user_uuid 1 EX 1800`}</pre>
      </div>
    </div>
  );
}

// ─── MAIN APP ────────────────────────────────────────────────────────────────
export default function TennisQueueDocs() {
  const [tab, setTab] = useState("architecture");

  return (
    <div style={{
      minHeight: "100vh",
      background: "#060606",
      color: "#fff",
      fontFamily: "'Courier New', monospace",
      padding: "0 0 60px",
    }}>
      {/* Header */}
      <div style={{
        borderBottom: "1px solid #111",
        padding: "28px 32px 20px",
        background: "#060606",
        position: "sticky", top: 0, zIndex: 10
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
          <span style={{ fontSize: 28 }}>🎾</span>
          <div>
            <div style={{ fontSize: 11, letterSpacing: 4, color: "#00E5A0", fontWeight: 700 }}>
              COURTQUEUE
            </div>
            <div style={{ fontSize: 10, color: "#333", letterSpacing: 2 }}>
              SYSTEM DESIGN REFERENCE
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 4 }}>
          {TAB_DATA.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} style={{
              background: tab === t.id ? "#00E5A020" : "transparent",
              border: `1px solid ${tab === t.id ? "#00E5A0" : "#1a1a1a"}`,
              color: tab === t.id ? "#00E5A0" : "#444",
              borderRadius: 5, padding: "6px 14px", cursor: "pointer",
              fontSize: 10, fontFamily: "'Courier New', monospace",
              fontWeight: 700, letterSpacing: 1, transition: "all 0.2s"
            }}>
              {t.label.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div style={{ padding: "28px 32px", maxWidth: 860, margin: "0 auto" }}>
        {tab === "architecture" && <ArchitectureDiagram />}
        {tab === "datamodel" && <DataModel />}
        {tab === "queueflow" && <QueueFlow />}
      </div>
    </div>
  );
}
