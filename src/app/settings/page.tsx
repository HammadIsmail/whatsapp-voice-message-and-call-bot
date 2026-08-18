"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Voice = { id: string; name: string; description: string; gender: string; age: string; accent: string; tags: string[] };
const fallback = { id: "street-vendor", name: "Street Vendor", description: "Energetic street character.", gender: "Male", age: "Adult", accent: "Standard", tags: ["Energetic"] };

export default function SettingsPage() {
  const [voices, setVoices] = useState<Voice[]>([fallback]);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [autoReply, setAutoReply] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState(fallback.id);
  const [savedVoice, setSavedVoice] = useState(fallback.id);
  const [search, setSearch] = useState("");
  const [accentFilter, setAccentFilter] = useState("All");
  const [genderFilter, setGenderFilter] = useState("All");
  const [ageFilter, setAgeFilter] = useState("All");
  const [loadingPreview, setLoadingPreview] = useState("");
  const [playing, setPlaying] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/voices").then((response) => response.json()),
      fetch("/api/voices/preview").then((response) => response.json()),
      fetch("/api/dashboard/settings").then((response) => response.json()),
    ]).then(([voiceData, previewData, settings]) => {
      if (voiceData.voices?.length) setVoices(voiceData.voices);
      if (previewData.previews) setPreviews(previewData.previews);
      if (typeof settings.autoReply === "boolean") setAutoReply(settings.autoReply);
      if (settings.autoVoiceId) { setSelectedVoice(settings.autoVoiceId); setSavedVoice(settings.autoVoiceId); }
    }).catch(() => setNotice("Some settings could not be loaded."));
    return () => audioRef.current?.pause();
  }, []);

  const filterOptions = useMemo(() => ({
    accents: ["All", ...Array.from(new Set(voices.map((voice) => voice.accent))).sort()],
    genders: ["All", ...Array.from(new Set(voices.map((voice) => voice.gender))).sort()],
    ages: ["All", ...Array.from(new Set(voices.map((voice) => voice.age))).sort()],
  }), [voices]);
  const visible = useMemo(() => {
    const query = search.toLowerCase().trim();
    return voices.filter((voice) => {
      const matchesSearch = !query || `${voice.name} ${voice.description} ${voice.accent} ${voice.gender} ${voice.age} ${voice.tags.join(" ")}`.toLowerCase().includes(query);
      return matchesSearch && (accentFilter === "All" || voice.accent === accentFilter) && (genderFilter === "All" || voice.gender === genderFilter) && (ageFilter === "All" || voice.age === ageFilter);
    });
  }, [accentFilter, ageFilter, genderFilter, search, voices]);
  const voiceName = voices.find((voice) => voice.id === savedVoice)?.name || savedVoice;

  async function persist(nextAuto = autoReply, nextVoice = selectedVoice) {
    setSaving(true); setNotice("");
    const response = await fetch("/api/dashboard/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ autoReply: nextAuto, autoVoiceId: nextVoice }) });
    const payload = await response.json(); setSaving(false);
    if (!response.ok) { setNotice(payload.error || "Could not save settings."); return false; }
    setAutoReply(payload.autoReply); setSelectedVoice(payload.autoVoiceId); setSavedVoice(payload.autoVoiceId); setNotice("Settings saved."); return true;
  }

  async function playPreview(voiceId: string) {
    if (playing === voiceId) { audioRef.current?.pause(); setPlaying(""); return; }
    setLoadingPreview(voiceId); setNotice("");
    let audioUrl = previews[voiceId];
    if (!audioUrl) {
      const response = await fetch("/api/voices/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ voiceId }) });
      const payload = await response.json();
      if (!response.ok) { setLoadingPreview(""); setNotice(payload.error || "Preview failed."); return; }
      audioUrl = payload.audioUrl; setPreviews((current) => ({ ...current, [voiceId]: audioUrl }));
    }
    audioRef.current?.pause();
    const audio = new Audio(audioUrl); audioRef.current = audio; setPlaying(voiceId); setLoadingPreview("");
    audio.onended = () => setPlaying(""); audio.onerror = () => { setPlaying(""); setNotice("This preview could not be played."); };
    await audio.play().catch(() => setNotice("Browser blocked audio playback."));
  }

  return (
    <main className="min-h-screen bg-[#f2f4f0]">
      <header className="border-b border-[#153c30]/10 bg-white/80 px-4 py-5 backdrop-blur sm:px-6 lg:px-8"><div className="mx-auto max-w-6xl"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#7c8982]">Workspace</p><h1 className="font-serif text-3xl font-semibold">Settings</h1><p className="mt-1 text-sm text-[#6e7b74]">Control automation and choose how your business sounds.</p></div></header>
      <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6 lg:p-8">
        <section className="rounded-3xl border border-[#153c30]/10 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-start justify-between gap-5"><div><div className="flex items-center gap-2"><span className="grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-700">✦</span><div><h2 className="font-bold">Automatic replies</h2><p className="text-[10px] font-bold uppercase tracking-wider text-[#839088]">Automation</p></div></div><p className="mt-4 max-w-xl text-sm leading-6 text-[#647269]">Reply automatically to new messages using your selected voice. Voice notes are understood before a reply is created.</p></div><button role="switch" aria-checked={autoReply} disabled={saving} onClick={() => void persist(!autoReply, savedVoice)} className={`relative mt-1 h-8 w-14 shrink-0 rounded-full transition ${autoReply ? "bg-emerald-500" : "bg-[#bac3be]"}`}><span className={`absolute top-1 size-6 rounded-full bg-white shadow transition ${autoReply ? "left-7" : "left-1"}`}/></button></div><div className={`mt-5 rounded-2xl px-4 py-3 text-xs font-bold ${autoReply ? "bg-emerald-50 text-emerald-700" : "bg-[#f2f4f1] text-[#718078]"}`}>{autoReply ? `Active · New messages reply automatically with ${voiceName}` : "Off · New messages wait for manual approval"}</div></section>

        <section className="rounded-3xl border border-[#153c30]/10 bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#7e8b84]">Voice agent</p><h2 className="mt-1 font-serif text-3xl font-semibold">Choose your voice</h2><p className="mt-1 text-sm text-[#6e7b74]">Listen to a preview, compare styles, and select the voice that fits your business.</p></div><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search 82 voices…" className="h-11 w-full rounded-xl border border-[#153c30]/10 bg-[#fafbf8] px-4 text-sm outline-none focus:border-[#34725a] sm:w-64"/></div>
          <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-[#f2f5f1] p-2.5"><label className="min-w-0"><span className="mb-1 block text-[8px] font-bold uppercase tracking-wider text-[#829087]">Accent</span><select value={accentFilter} onChange={(event) => setAccentFilter(event.target.value)} className="h-10 w-full rounded-xl border border-[#153c30]/10 bg-white px-2 text-xs font-bold outline-none focus:border-[#34725a]">{filterOptions.accents.map((option) => <option key={option}>{option}</option>)}</select></label><label className="min-w-0"><span className="mb-1 block text-[8px] font-bold uppercase tracking-wider text-[#829087]">Gender</span><select value={genderFilter} onChange={(event) => setGenderFilter(event.target.value)} className="h-10 w-full rounded-xl border border-[#153c30]/10 bg-white px-2 text-xs font-bold outline-none focus:border-[#34725a]">{filterOptions.genders.map((option) => <option key={option}>{option}</option>)}</select></label><label className="min-w-0"><span className="mb-1 block text-[8px] font-bold uppercase tracking-wider text-[#829087]">Age</span><select value={ageFilter} onChange={(event) => setAgeFilter(event.target.value)} className="h-10 w-full rounded-xl border border-[#153c30]/10 bg-white px-2 text-xs font-bold outline-none focus:border-[#34725a]">{filterOptions.ages.map((option) => <option key={option}>{option}</option>)}</select></label></div>
          <div className="mt-3 flex items-center justify-between"><p className="text-[10px] font-bold text-[#7e8b84]">{visible.length} of {voices.length} voices</p>{(accentFilter !== "All" || genderFilter !== "All" || ageFilter !== "All") && <button onClick={() => { setAccentFilter("All"); setGenderFilter("All"); setAgeFilter("All"); }} className="text-[10px] font-bold text-[#34725a]">Clear filters</button>}</div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{visible.map((voice) => { const chosen = selectedVoice === voice.id; const cached = !!previews[voice.id]; return <article key={voice.id} className={`rounded-2xl border p-4 transition ${chosen ? "border-[#34725a] bg-[#e8f0eb] ring-2 ring-[#34725a]/10" : "border-[#153c30]/8 bg-[#fbfcfa]"}`}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate text-sm font-bold">{voice.name}</h3><p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-[#849089]">{voice.accent} · {voice.gender} · {voice.age}</p></div><button aria-label={`Play ${voice.name} preview`} onClick={() => playPreview(voice.id)} disabled={loadingPreview === voice.id} className={`grid size-10 shrink-0 place-items-center rounded-full transition ${playing === voice.id ? "bg-[#174838] text-white" : "bg-white text-[#174838] shadow-sm"}`}>{loadingPreview === voice.id ? <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"/> : playing === voice.id ? "■" : "▶"}</button></div><p className="mt-3 line-clamp-2 min-h-10 text-xs leading-5 text-[#69766f]">{voice.description}</p><div className="mt-3 flex items-center justify-between"><span className="text-[9px] font-bold text-[#89958f]">{cached ? "PREVIEW CACHED" : "GENERATES ON FIRST PLAY"}</span><button onClick={() => setSelectedVoice(voice.id)} className={`rounded-full px-3 py-1.5 text-[10px] font-bold ${chosen ? "bg-[#174838] text-white" : "border border-[#174838]/15 bg-white text-[#174838]"}`}>{chosen ? "Selected" : "Select"}</button></div></article>; })}{visible.length === 0 && <div className="col-span-full rounded-2xl border border-dashed border-[#153c30]/15 py-12 text-center"><p className="text-sm font-bold text-[#5f6e66]">No matching voices</p><button onClick={() => { setSearch(""); setAccentFilter("All"); setGenderFilter("All"); setAgeFilter("All"); }} className="mt-2 text-xs font-bold text-[#34725a]">Reset search and filters</button></div>}</div>
          <div className="sticky bottom-20 mt-5 flex items-center justify-between gap-4 rounded-2xl border border-[#153c30]/10 bg-white/95 p-3 shadow-xl backdrop-blur lg:bottom-4"><div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-wider text-[#839088]">Default voice</p><p className="truncate text-sm font-bold">{voices.find((voice) => voice.id === selectedVoice)?.name || selectedVoice}</p></div><button onClick={() => void persist(autoReply, selectedVoice)} disabled={saving || selectedVoice === savedVoice} className="h-11 rounded-full bg-[#174838] px-6 text-xs font-bold text-white disabled:opacity-40">{saving ? "Saving…" : "Save voice"}</button></div>
        </section>

        {notice && <div className="fixed inset-x-4 bottom-20 z-50 mx-auto max-w-sm rounded-full bg-[#17231e] px-4 py-3 text-center text-xs font-bold text-white shadow-xl lg:bottom-6">{notice}</div>}
      </div>
    </main>
  );
}
