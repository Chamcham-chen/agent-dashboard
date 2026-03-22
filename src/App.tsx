import { useState, useMemo } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

const COLORS = ["#3b82f6", "#8b5cf6", "#f59e0b", "#10b981", "#ef4444", "#ec4899", "#06b6d4", "#f97316", "#6366f1", "#14b8a6"];

const monthsList = ["10", "11", "12", "01", "02", "03"];
const losNames = ["Assurance", "Tax & Legal", "Consulting", "Deals", "IFS"];
const buMap = {
  Assurance: ["A1", "A7", "A8", "A2", "A3"],
  "Tax & Legal": ["TLS1", "TLS2", "TLS3"],
  Consulting: ["MC", "Strategy", "Tech"],
  Deals: ["CF", "Val", "M&A"],
  IFS: ["Finance", "IT", "HR"],
};
const models = ["GPT-4o", "Claude 3.5 Sonnet", "GPT-4o mini", "Gemini 1.5 Pro", "Claude 3 Opus"];
const agentPool = [
  "PwC Tax Assistant", "Contract Reviewer", "Audit Helper", "ESG Analyzer",
  "Meeting Summarizer", "Code Copilot", "Data Extractor", "Translation Bot",
  "Risk Assessor", "Proposal Writer", "Financial Modeler", "HR Policy Bot",
  "Legal Drafter", "Market Research", "Client Briefing", "Invoice Parser",
  "Compliance Checker", "Slide Generator", "Email Drafter", "Knowledge Search"
];

const mkRng = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = Math.imul(31, h) + s.charCodeAt(i) | 0; return () => { h = Math.imul(h ^ h >>> 16, 0x45d9f3b); h = Math.imul(h ^ h >>> 13, 0x45d9f3b); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };
const rng = mkRng("agentdash2026v2");

const agentRecords = [];
losNames.forEach(los => {
  (buMap[los] || []).forEach(bu => {
    agentPool.forEach(agent => {
      if (rng() > 0.3) {
        const conv = Math.floor(rng() * 300) + 10;
        const model = models[Math.floor(rng() * models.length)];
        const month = monthsList[Math.floor(rng() * monthsList.length)];
        agentRecords.push({ los, bu, agent, model, conversations: conv, month });
      }
    });
  });
});

// Also generate non-agent chat records for the ratio
const totalChatsPerMonth = {};
const agentChatsPerMonth = {};
monthsList.forEach(m => {
  totalChatsPerMonth[m] = Math.floor(rng() * 2000) + 3000;
  agentChatsPerMonth[m] = Math.floor(totalChatsPerMonth[m] * (0.35 + rng() * 0.3));
});

const Chip = ({ label, active, onClick }) => (
  <button onClick={onClick} className={`px-2.5 py-1 text-xs rounded-md transition-all font-medium text-left ${active ? "bg-blue-600 text-white shadow-sm" : "bg-gray-100 text-gray-500 hover:bg-gray-200"}`}>
    {label}
  </button>
);

const MultiChip = ({ label, active, onClick }) => (
  <button onClick={onClick} className={`px-2 py-0.5 text-xs rounded transition-all ${active ? "bg-blue-500 text-white" : "bg-gray-100 text-gray-500 hover:bg-gray-200"}`}>
    {label}
  </button>
);

export default function AgentModelDashboard() {
  const [selMonths, setSelMonths] = useState(new Set(monthsList));
  const [selLos, setSelLos] = useState("All");
  const [selBu, setSelBu] = useState("All");
  const [selAgent, setSelAgent] = useState(null);

  const toggleMonth = (m) => {
    setSelMonths(prev => {
      const n = new Set(prev);
      if (n.has(m)) { if (n.size > 1) n.delete(m); } else n.add(m);
      return n;
    });
  };

  const availBus = selLos === "All" ? [] : (buMap[selLos] || []);
  const topN = selBu !== "All" ? 3 : selLos !== "All" ? 5 : 10;

  const handleLosChange = (los) => { setSelLos(los); setSelBu("All"); setSelAgent(null); };
  const handleBuChange = (bu) => { setSelBu(bu); setSelAgent(null); };

  const filtered = useMemo(() => {
    let d = agentRecords.filter(r => selMonths.has(r.month));
    if (selLos !== "All") d = d.filter(r => r.los === selLos);
    if (selBu !== "All") d = d.filter(r => r.bu === selBu);
    return d;
  }, [selMonths, selLos, selBu]);

  const agentAgg = useMemo(() => {
    const m = {};
    filtered.forEach(r => {
      if (!m[r.agent]) m[r.agent] = { agent: r.agent, conversations: 0, models: {} };
      m[r.agent].conversations += r.conversations;
      m[r.agent].models[r.model] = (m[r.agent].models[r.model] || 0) + r.conversations;
    });
    return Object.values(m).sort((a, b) => b.conversations - a.conversations);
  }, [filtered]);

  const topAgents = agentAgg.slice(0, topN);

  // Agent usage ratio: chats that used agent / total chats
  const totalChats = useMemo(() => {
    let t = 0; selMonths.forEach(m => { t += totalChatsPerMonth[m] || 0; }); return t;
  }, [selMonths]);
  const agentChats = useMemo(() => {
    let t = 0; selMonths.forEach(m => { t += agentChatsPerMonth[m] || 0; }); return t;
  }, [selMonths]);
  const agentRate = totalChats > 0 ? Math.round(agentChats / totalChats * 100) : 0;

  // Model pie: default = all filtered, if agent selected = that agent's model breakdown
  const modelPie = useMemo(() => {
    const m = {};
    if (selAgent) {
      const found = agentAgg.find(a => a.agent === selAgent);
      if (found) {
        Object.entries(found.models).forEach(([name, val]) => { m[name] = (m[name] || 0) + val; });
      }
    } else {
      filtered.forEach(r => { m[r.model] = (m[r.model] || 0) + r.conversations; });
    }
    return Object.entries(m).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [filtered, selAgent, agentAgg]);

  const modelPieTotal = modelPie.reduce((s, d) => s + d.value, 0);

  return (
    <div className="bg-gray-900 min-h-screen p-3">
      <div className="max-w-6xl mx-auto">
        <div className="bg-gray-800 rounded-t-lg px-4 py-2.5 flex items-center gap-2">
          <div className="w-6 h-6 bg-yellow-400 rounded flex items-center justify-center text-xs font-bold text-gray-900">P</div>
          <span className="text-white font-semibold text-sm">Agent & Model Dashboard in Portal</span>
        </div>

        <div className="bg-gray-100 rounded-b-lg p-4">
          <div className="grid grid-cols-12 gap-3" style={{ minHeight: 520 }}>

            {/* ====== LEFT: Slicers ====== */}
            <div className="col-span-3 bg-white rounded-lg p-3 shadow-sm border flex flex-col gap-4">
              {/* Month */}
              <div>
                <p className="text-xs font-bold text-gray-500 mb-1.5">月份（可複選）</p>
                <div className="flex flex-wrap gap-1">
                  {monthsList.map(m => (
                    <MultiChip key={m} label={m} active={selMonths.has(m)} onClick={() => toggleMonth(m)} />
                  ))}
                </div>
              </div>

              {/* LoS */}
              <div>
                <p className="text-xs font-bold text-gray-500 mb-1.5">LoS</p>
                <div className="flex flex-col gap-1">
                  <Chip label="All" active={selLos === "All"} onClick={() => handleLosChange("All")} />
                  {losNames.map(l => (
                    <Chip key={l} label={l} active={selLos === l} onClick={() => handleLosChange(l)} />
                  ))}
                </div>
              </div>

              {/* BU */}
              <div>
                <p className="text-xs font-bold text-gray-500 mb-1.5">BU</p>
                {selLos === "All" ? (
                  <p className="text-xs text-gray-400 italic">先選擇 LoS</p>
                ) : (
                  <div className="flex flex-col gap-1">
                    <Chip label="All" active={selBu === "All"} onClick={() => handleBuChange("All")} />
                    {availBus.map(b => (
                      <Chip key={b} label={b} active={selBu === b} onClick={() => handleBuChange(b)} />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* ====== MIDDLE ====== */}
            <div className="col-span-5 flex flex-col gap-3">
              {/* Agent Usage Rate - chat level */}
              <div className="bg-white rounded-lg p-4 shadow-sm border text-center">
                <p className="text-xs text-gray-500 mb-2">每則 Chat 對話中有使用 Agent 的比例</p>
                <div className="flex items-center justify-center gap-4">
                  <div className="relative w-20 h-20">
                    <svg viewBox="0 0 100 100" className="w-full h-full">
                      <circle cx="50" cy="50" r="40" fill="none" stroke="#e5e7eb" strokeWidth="8" />
                      <circle cx="50" cy="50" r="40" fill="none" stroke="#3b82f6" strokeWidth="8"
                        strokeDasharray={`${agentRate * 2.51} 251`} strokeLinecap="round"
                        transform="rotate(-90 50 50)" />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-lg font-bold text-blue-600">{agentRate}%</span>
                    </div>
                  </div>
                  <div className="text-left">
                    <p className="text-xs text-gray-500">使用 Agent 的對話：<span className="font-bold text-gray-700">{agentChats.toLocaleString()}</span></p>
                    <p className="text-xs text-gray-500">全部 Chat 對話：<span className="font-bold text-gray-700">{totalChats.toLocaleString()}</span></p>
                  </div>
                </div>
              </div>

              {/* Model Pie - linked to agent selection */}
              <div className="bg-white rounded-lg p-3 shadow-sm border flex-1 flex flex-col">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-semibold text-gray-600">
                    {selAgent ? `🔍 ${selAgent} 的 Model 佔比` : "Model 佔比（全部對話）"}
                  </p>
                  {selAgent && (
                    <button onClick={() => setSelAgent(null)} className="text-xs text-blue-500 hover:underline">
                      ✕ 取消選取
                    </button>
                  )}
                </div>
                <div className="flex-1">
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie data={modelPie} cx="50%" cy="50%" innerRadius={45} outerRadius={90} paddingAngle={2} dataKey="value"
                        label={({ name, value }) => {
                          const pct = modelPieTotal > 0 ? Math.round(value / modelPieTotal * 100) : 0;
                          const short = name.length > 12 ? name.slice(0, 12) + "…" : name;
                          return `${short} ${pct}%`;
                        }}
                        style={{ fontSize: 9 }}>
                        {modelPie.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ fontSize: 11 }} formatter={(val) => [val.toLocaleString(), "對話數"]} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* ====== RIGHT: Agent List ====== */}
            <div className="col-span-4 bg-white rounded-lg p-3 shadow-sm border flex flex-col">
              <p className="text-xs font-semibold text-gray-600 mb-2">Agent Name</p>
              <div className="flex-1 overflow-auto">
                {topAgents.length === 0 ? (
                  <div className="flex items-center justify-center h-full">
                    <p className="text-xs text-gray-400">無資料</p>
                  </div>
                ) : (
                  topAgents.map((a, i) => (
                    <div key={a.agent}
                      onClick={() => setSelAgent(selAgent === a.agent ? null : a.agent)}
                      className={`flex items-center justify-between py-2.5 px-3 rounded-lg cursor-pointer transition-all mb-1 ${selAgent === a.agent ? "bg-blue-50 ring-1 ring-blue-300" : "hover:bg-gray-50"}`}>
                      <div className="flex items-center gap-2.5">
                        <span className={`text-sm font-bold w-6 text-center ${i === 0 ? "text-yellow-500" : i === 1 ? "text-gray-400" : i === 2 ? "text-amber-600" : "text-gray-300"}`}>
                          {i + 1}
                        </span>
                        <span className={`text-xs font-medium ${selAgent === a.agent ? "text-blue-700" : "text-gray-800"}`}>{a.agent}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-400">{a.conversations.toLocaleString()}</span>
                        {selAgent === a.agent && <span className="text-xs text-blue-500">●</span>}
                      </div>
                    </div>
                  ))
                )}
              </div>
              {selAgent && (
                <div className="pt-2 border-t border-gray-100 mt-2">
                  <p className="text-xs text-gray-400 text-center">已選取 <span className="text-blue-600 font-semibold">{selAgent}</span>，左側 Model 佔比已連動 👈</p>
                </div>
              )}
            </div>

          </div>
        </div>

        <p className="text-center text-xs text-gray-500 mt-2">💡 賦能優先 — 不獵巫 · 不毒性競爭 · 客觀呈現 | 🔒 RLS 已規劃</p>
      </div>
    </div>
  );
}
