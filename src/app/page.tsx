"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, BarChart3, Boxes, CalendarDays, Check, ChevronDown, CirclePlus, ClipboardList, Gauge, Hammer, HardDriveUpload, KeyRound, LayoutDashboard, Leaf, LogOut, Package, Plus, Search, Trash2, Truck, Users, X } from "lucide-react";

type Product = { id: string; code: string; name: string; category: string; price: number; stock: number };
type Order = { id: number; number: number; customer: string; productId: string; quantity: number; total: number; stage: string; soldAt: string; product: Product };
type ProductionStep = { id: string; label: string };
type WorkshopSettings = { stages: ProductionStep[]; categories: string[] };
type Data = { products: Product[]; orders: Order[]; settings: WorkshopSettings };
type AppUser = { id: string; name: string; email: string; role: "OWNER" | "ADMIN" | "USER"; mustChangePassword: boolean };
const defaultSettings: WorkshopSettings = { stages: [{ id: "BEKLIYOR", label: "Bekliyor" }, { id: "KESIM", label: "Kesim" }, { id: "MONTAJ", label: "Montaj" }, { id: "ZIMPARA", label: "Zımpara" }, { id: "CILA", label: "Cila" }, { id: "TAMAMLANDI", label: "Tamamlandı" }], categories: ["Masa", "Sandalye", "Konsol", "Kitaplık", "Dolap", "Diğer"] };
const money = (n: number) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(n);
const dateText = (d: string) => new Date(d).toLocaleDateString("tr-TR", { day: "numeric", month: "short" });

export default function Home() {
  const [data, setData] = useState<Data>({ products: [], orders: [], settings: defaultSettings });
  const [view, setView] = useState("Genel Bakış");
  const [modal, setModal] = useState<"product" | "order" | "user" | "users" | "password" | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [period, setPeriod] = useState("month");
  const refresh = useCallback(async () => { const res = await fetch("/api/data", { cache: "no-store" }); if (res.ok) setData(await res.json()); }, []);
  useEffect(() => { fetch("/api/auth/me", { cache: "no-store" }).then(async response => { if (response.ok) { const result = await response.json(); setUser(result.user); setView(result.user.role === "USER" ? "Üretim Takibi" : "Genel Bakış"); } }).catch(() => {}).finally(() => setAuthChecked(true)); }, []);
  useEffect(() => { if (user) void refresh(); }, [user, refresh]);
  const act = async (url: string, method: string, payload?: unknown) => {
    setBusy(true);
    try { const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, ...(payload ? { body: JSON.stringify(payload) } : {}) }); const body = await res.json(); if (!res.ok) throw new Error(body.error || "İşlem tamamlanamadı."); await refresh(); setNotice("İşlem başarıyla kaydedildi."); setModal(null); }
    catch (e) { setNotice(e instanceof Error ? e.message : "Bir hata oluştu."); } finally { setBusy(false); window.setTimeout(() => setNotice(""), 3500); }
  };
  const productCodeIndex = useMemo(() => new Map(data.products.map(product => [product.code.toLocaleLowerCase("tr-TR"), product])), [data.products]);
  const searched = useMemo(() => { const q = query.trim().toLocaleLowerCase("tr-TR"); if (!q) return data.products; const exactCodeMatch = productCodeIndex.get(q); return exactCodeMatch ? [exactCodeMatch] : data.products.filter(p => `${p.code} ${p.name} ${p.category}`.toLocaleLowerCase("tr-TR").includes(q)); }, [data.products, productCodeIndex, query]);
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const dailyOrders = data.orders.filter(o => new Date(o.soldAt) >= todayStart);
  const monthlyOrders = data.orders.filter(o => new Date(o.soldAt) >= monthStart);
  const stages = data.settings.stages.map(stage => stage.id);
  const stageName = Object.fromEntries(data.settings.stages.map(stage => [stage.id, stage.label]));
  const pipeline = data.settings.stages.slice(1, -1).map(s => ({ stage: s.id, count: data.orders.filter(o => o.stage === s.id).length }));
  const completed = data.orders.filter(o => o.stage === "TAMAMLANDI").length;
  const salesOrders = period === "day" ? dailyOrders : monthlyOrders;
  const salesTotal = salesOrders.reduce((sum, o) => sum + o.total, 0);
  const allNav = [{ name: "Genel Bakış", icon: LayoutDashboard }, { name: "Siparişler", icon: ClipboardList }, { name: "Üretim Takibi", icon: Hammer }, { name: "Stok Yönetimi", icon: Boxes }, { name: "Raporlar", icon: BarChart3 }];
  const stepOrder = async (order: Order) => { const index = stages.indexOf(order.stage); const next = stages[index + 1]; if (next) await act("/api/orders", "PATCH", { id: order.id, stage: next }); };
  const removeOrder = (order: Order) => { if (window.confirm(`#${String(order.number).padStart(4, "0")} siparişi silinsin mi? Bu işlem geri alınamaz.`)) void act(`/api/orders?id=${order.id}`, "DELETE"); };
  const activeQueue = [...data.orders].filter(o=>o.stage!=="TAMAMLANDI").sort((a,b)=>new Date(a.soldAt).getTime()-new Date(b.soldAt).getTime() || a.number-b.number);
  const recent = [...data.orders].slice(0, 5);
  const stockMax = Math.max(12, ...data.products.map(p => p.stock));

  const login = async (email: string, password: string) => {
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      const result = await response.json().catch(() => null) as { error?: string; user?: AppUser } | null;
      if (!result || typeof result !== "object" || Array.isArray(result)) {
        throw new Error(`Giriş hizmeti geçerli yanıt vermedi (HTTP ${response.status}). Lütfen tekrar deneyin.`);
      }
      if (!response.ok) throw new Error(result.error || "Giriş yapılamadı.");
      if (!result.user || typeof result.user.role !== "string") throw new Error("Giriş yanıtı eksik. Lütfen tekrar deneyin.");
      setUser(result.user); setView(result.user.role === "USER" ? "Üretim Takibi" : "Genel Bakış"); await refresh();
      if (result.user.mustChangePassword) setModal("password");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Giriş yapılamadı."); }
    finally { setBusy(false); }
  };

  const saveSettings = async (nextSettings: WorkshopSettings) => {
    setBusy(true);
    try {
      const response = await fetch("/api/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(nextSettings) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Ayarlar kaydedilemedi.");
      setData(current => ({ ...current, settings: result }));
      setNotice("Atölye ayarları kaydedildi.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Ayarlar kaydedilemedi."); }
    finally { setBusy(false); }
  };

  const createProductForOrder = async (payload: Record<string, unknown>) => {
    const response = await fetch("/api/products", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Ürün eklenemedi.");
    await refresh();
    return result as Product;
  };

  if (!authChecked) return <div className="auth-loading"><Leaf size={26}/> Ağaçkabuğu Atölyesi</div>;
  if (!user) return <LoginPanel busy={busy} notice={notice} login={login}/>;
  const nav = user.role === "USER" ? [allNav[2]] : allNav;
  const canManage = user.role !== "USER";

  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Leaf size={25}/></div><div><b>Ağaçkabuğu</b><small>MOBİLYA ATÖLYESİ</small></div></div>
      <div className="side-rule"/><div className="nav-label">ÇALIŞMA ALANI</div>
      <nav>{nav.map(({ name, icon: Icon }) => <button key={name} className={`nav-item ${view === name ? "selected" : ""}`} onClick={() => setView(name)}><Icon size={19}/><span>{name}</span>{name === "Siparişler" && <em>{data.orders.filter(o => o.stage !== "TAMAMLANDI").length}</em>}</button>)}</nav>
      <div className="side-bottom">
        {profileOpen && <div className="profile-menu"><div className="menu-identity"><b>{user.name}</b><small>{user.email}</small><span>{user.role === "OWNER" ? "Ana yönetici" : user.role === "ADMIN" ? "Yönetici hesabı" : "Atölye kullanıcısı"}</span></div>{user.role !== "USER" && <button onClick={() => { setProfileOpen(false); setView("Yönetici Paneli"); }}><Gauge size={16}/> Yönetici paneli</button>}{user.role === "OWNER" && <><button onClick={() => { setProfileOpen(false); setModal("user"); }}><CirclePlus size={16}/> Yeni kullanıcı ekle</button><button onClick={() => { setProfileOpen(false); setModal("users"); }}><Users size={16}/> Kullanıcı yönetimi</button></>}<button onClick={() => { setProfileOpen(false); setModal("password"); }}><KeyRound size={16}/> Parolamı değiştir</button><button className="menu-logout" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); setUser(null); setData({ products: [], orders: [], settings: defaultSettings }); }}><LogOut size={16}/> Oturumu kapat</button></div>}
        <button className="profile" onClick={() => setProfileOpen(open => !open)} aria-expanded={profileOpen}><div className="avatar">{user.name.split(/\s+/).slice(0,2).map(part => part[0]).join("").toLocaleUpperCase("tr-TR")}</div><div><b>{user.name}</b><small>{user.role === "ADMIN" ? "Atölye yöneticisi" : "Atölye kullanıcısı"}</small></div><ChevronDown size={15} className={profileOpen ? "profile-chevron open" : "profile-chevron"}/></button>
      </div>
    </aside>
    <main className="main">
      <header className="topline"><div className="crumb">Çalışma alanı <span>/</span> {view}</div><div className="today"><CalendarDays size={16}/>{new Date().toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}</div></header>
      <div className="heading"><div><div className="eyebrow">AĞAÇKABUĞU ATÖLYESİ</div><h1>{view === "Genel Bakış" ? "Atölye Panosu" : view}</h1><p>{view === "Genel Bakış" ? "Siparişlerin ve üretimin günlük görünümü." : view === "Siparişler" ? "Yeni siparişleri kaydedin ve tüm işlerin durumunu izleyin." : view === "Üretim Takibi" ? "Her işi atölyedeki aşamalar boyunca ilerletin." : view === "Stok Yönetimi" ? "Ürünlerinizi, miktarlarını ve ürün kodlarını yönetin." : view === "Yönetici Paneli" ? "Atölye aşamalarını ve ürün kategorilerini yönetin." : "Günlük ve aylık satış performansınızı inceleyin."}</p></div><div className="heading-actions">{canManage && view !== "Raporlar" && view !== "Yönetici Paneli" && <button className="button primary" onClick={() => setModal(view === "Stok Yönetimi" ? "product" : "order")}><Plus size={16}/>{view === "Stok Yönetimi" ? "Ürün ekle" : "Yeni sipariş"}</button>}</div></div>
      {notice && <div className="notice">{notice}<button onClick={() => setNotice("")}><X size={15}/></button></div>}

      {view === "Genel Bakış" && <>
        <section className="stats"><Stat icon={<ClipboardList/>} label="Bekleyen siparişler" value={data.orders.filter(o => o.stage !== "TAMAMLANDI").length} note="Üretim sırasında"/><Stat icon={<Package/>} label="Ürün çeşidi" value={data.products.length} note="Atölye kataloğu"/><Stat icon={<Truck/>} label="Üretimde" value={data.orders.filter(o => o.stage !== "BEKLIYOR" && o.stage !== "TAMAMLANDI").length} note="Aktif iş emri"/><Stat icon={<BarChart3/>} label="Bu ay satış" value={money(monthlyOrders.reduce((s,o)=>s+o.total,0))} note={`${monthlyOrders.length} sipariş`} compact/></section>
        <div className="overview-grid"><section className="panel pipeline-panel"><div className="panel-head"><div><h2>Üretim akışı</h2><p>Siparişlerin atölyedeki dağılımı</p></div><button className="text-link" onClick={() => setView("Üretim Takibi")}>Üretime git <span>→</span></button></div><div className="pipeline">{pipeline.map(({stage,count},i)=><div className="stage-card" key={stage}><div className={`stage-number s${i}`}><span>0{i+1}</span></div><div><b>{stageName[stage]}</b><small>{count} iş emri</small></div><ChevronDown size={15} className="stage-chevron"/></div>)}</div></section>
        <section className="panel stock-panel"><div className="panel-head"><div><h2>Stok durumu</h2><p>Mevcut ürün seviyeleri</p></div><button className="icon-button" title="Stok yönetimi" onClick={() => setView("Stok Yönetimi")}><Boxes size={18}/></button></div><div className="mini-stock">{data.products.slice(0,4).map((p,i)=><div className="stock-line" key={p.id}><div className={`wood-swatch wood${i%4}`}/><div className="stock-info"><b>{p.name}</b><div className="progress"><i style={{width:`${Math.min(100,Math.round(p.stock/stockMax*100))}%`}}/></div></div><span className="stock-num">{p.stock} <small>adet</small></span></div>)}</div></section>
        </div>
        <div className="lower-grid"><section className="panel orders-panel"><div className="panel-head"><div><h2>Son siparişler</h2><p>Atölyeye gelen son işler</p></div><button className="text-link" onClick={() => setView("Siparişler")}>Tümünü gör <span>→</span></button></div><OrderTable orders={recent} advance={stepOrder} stageLabels={stageName} compact/></section><section className="panel sales-panel"><div className="panel-head"><div><h2>Satış özeti</h2><p>Gerçekleşen sipariş tutarı</p></div><button className="icon-button" onClick={() => setView("Raporlar")}><BarChart3 size={18}/></button></div><div className="sales-figure">{money(monthlyOrders.reduce((s,o)=>s+o.total,0))}</div><div className="sales-foot"><span className="trend"><BarChart3 size={15}/> {monthlyOrders.length} sipariş</span><span>Bu ay</span></div><div className="chart-bars">{[35,53,43,73,48,84,58,92,66,77,49,100].map((h,i)=><div key={i} title={`${i+1}. hafta`} style={{height:`${h}%`}} className={i===11?"bar current":"bar"}/>)}</div></section></div>
      </>}

      {view === "Siparişler" && <section className="panel full-panel"><div className="panel-head"><div><h2>Sipariş defteri</h2><p>{data.orders.length} kayıtlı sipariş</p></div></div><OrderTable orders={data.orders} advance={stepOrder} removeOrder={removeOrder} stageLabels={stageName}/></section>}
      {view === "Üretim Takibi" && <section className="panel full-panel"><div className="panel-head"><div><h2>Atölye iş akışı</h2><p>İş emirleri geliş sırasına göre listelenir. Bir işi ilerletmek için satırdaki düğmeye basın.</p></div><span className="queue-pill"><span/> {activeQueue.length} aktif iş</span></div><div className="work-list">{activeQueue.map(o=><div className="work-row" key={o.id}><div className="work-icon"><Hammer size={19}/></div><div className="work-main"><b>#{String(o.number).padStart(4,"0")} · {o.product.name}</b><small>{o.customer} · {o.quantity} adet</small></div><div className="work-track">{data.settings.stages.slice(1,-1).map((step,i)=><div key={step.id} className={`track-step ${stages.indexOf(o.stage)>i+1?"done":""} ${o.stage===step.id?"active":""}`}><span>{stages.indexOf(o.stage)>i+1?<Check size={12}/>:i+1}</span><small>{step.label}</small></div>)}</div><button className="button small" disabled={busy} onClick={()=>void stepOrder(o)}>{o.stage==="BEKLIYOR"?"Başlat":"İlerle"} →</button></div>)}</div>{!activeQueue.length&&<Empty text="Aktif üretim işi bulunmuyor."/>}</section>}
      {view === "Stok Yönetimi" && <section className="panel full-panel"><div className="panel-head"><div><h2>Ürün kataloğu</h2><p>Ürün koduyla hızlı arama · {data.products.length} ürün</p></div></div><div className="search-wrap"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Ürün adı, kodu veya kategori ara…"/><kbd>⌘ K</kbd></div><div className="product-list"><div className="product-head"><span>ÜRÜN</span><span>KATEGORİ</span><span>BİRİM FİYAT</span><span>STOK MİKTARI</span><span/></div>{searched.map((p,i)=><div className="product-row" key={p.id}><div className="product-name"><div className={`wood-swatch wood${i%4}`}/><div><b>{p.name}</b><small>{p.code}</small></div></div><span className="category-tag">{p.category}</span><b>{money(p.price)}</b><div className="qty-edit"><button disabled={p.stock===0||busy} onClick={()=>void act("/api/products","PATCH",{id:p.id,stock:p.stock-1})}>−</button><b>{p.stock}</b><button disabled={busy} onClick={()=>void act("/api/products","PATCH",{id:p.id,stock:p.stock+1})}>+</button><small>adet</small></div><button className="delete-button" title="Ürünü sil" onClick={()=>{if(window.confirm(`${p.name} stok kataloğundan kaldırılsın mı?`)) void act(`/api/products?id=${p.id}`,"DELETE");}}><Trash2 size={16}/></button></div>)}{!searched.length&&<Empty text="Aramanızla eşleşen ürün yok."/>}</div></section>}
      {view === "Raporlar" && <><section className="report-tools panel"><div><h2>Satış raporu</h2><p>Kaydedilen siparişlerin dönem özeti</p></div><div className="segmented"><button className={period==="day"?"active":""} onClick={()=>setPeriod("day")}>Günlük</button><button className={period==="month"?"active":""} onClick={()=>setPeriod("month")}>Aylık</button></div></section><section className="report-cards"><Stat icon={<BarChart3/>} label={period==="day"?"Bugünkü satış":"Aylık satış"} value={money(salesTotal)} note={`${salesOrders.length} sipariş kaydı`} compact/><Stat icon={<ClipboardList/>} label="Tamamlanan işler" value={data.orders.filter(o=>o.stage==="TAMAMLANDI").length} note="Üretimi biten siparişler"/><Stat icon={<Gauge/>} label="Ortalama sipariş" value={salesOrders.length?money(salesTotal/salesOrders.length):money(0)} note="Sipariş başına" compact/></section><section className="panel full-panel"><div className="panel-head"><div><h2>{period==="day"?"Bugünün":"Bu ayın"} siparişleri</h2><p>Tarih ve tutar bilgisi</p></div></div><OrderTable orders={salesOrders} advance={stepOrder} removeOrder={removeOrder} stageLabels={stageName}/></section></>}
      {view === "Yönetici Paneli" && canManage && <ManagerPanel settings={data.settings} busy={busy} save={saveSettings} owner={user.role === "OWNER"}/>}
    </main>
    {modal === "product" && <Modal type="product" products={data.products} categories={data.settings.categories} close={()=>setModal(null)} submit={payload=>act("/api/products","POST",payload)} createProduct={createProductForOrder} busy={busy}/>}
    {modal === "order" && <Modal type="order" products={data.products} categories={data.settings.categories} close={()=>setModal(null)} submit={payload=>act("/api/orders","POST",payload)} createProduct={createProductForOrder} busy={busy}/>}
    {modal === "user" && <UserModal close={()=>setModal(null)} allowAdmin={user.role === "OWNER"} submit={async payload=>{setBusy(true);try{const response=await fetch("/api/auth/users",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const result=await response.json();if(!response.ok)throw new Error(result.error||"Kullanıcı kaydedilemedi.");setNotice(`${result.name} için giriş bilgileri ${result.email} adresine gönderildi.`);setModal(null);}catch(error){setNotice(error instanceof Error?error.message:"Kullanıcı kaydedilemedi.");}finally{setBusy(false);}}} busy={busy}/>}
    {modal === "users" && <UsersModal close={()=>setModal(null)}/>}
    {modal === "password" && <PasswordModal required={user.mustChangePassword} close={()=>setModal(null)} submit={async (oldPassword,newPassword)=>{setBusy(true);try{const response=await fetch("/api/auth/password",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({oldPassword,newPassword})});const result=await response.json();if(!response.ok)throw new Error(result.error||"Parola değiştirilemedi.");setUser({...user,mustChangePassword:false});setModal(null);setNotice("Parolanız güncellendi.");}catch(error){setNotice(error instanceof Error?error.message:"Parola değiştirilemedi.");}finally{setBusy(false);}}} busy={busy}/>}
  </div>;
}

function Stat({icon,label,value,note,compact}:{icon:React.ReactNode;label:string;value:string|number;note:string;compact?:boolean}) { return <div className="stat-card"><div className="stat-top"><span className="stat-icon">{icon}</span><span>{label}</span></div><div className={`stat-value ${compact?"compact":""}`}>{value}</div><div className="stat-note">{note}</div></div>; }
function OrderTable({ orders, advance, removeOrder, stageLabels, compact = false }: { orders: Order[]; advance: (o: Order) => void; removeOrder?: (o: Order) => void; stageLabels: Record<string, string>; compact?: boolean }) {
  return <div className="table-scroll"><table>
    <thead><tr><th>SİPARİŞ</th><th>ÜRÜN</th><th>MÜŞTERİ</th>{!compact && <th>TUTAR</th>}<th>DURUM</th><th>TARİH</th>{!compact && <th />}</tr></thead>
    <tbody>{orders.map(order => <tr key={order.id}>
      <td className="order-no">#{String(order.number).padStart(4, "0")}</td>
      <td className="order-product">{order.product.name}<small>{order.quantity} adet</small></td>
      <td>{order.customer}</td>
      {!compact && <td>{money(order.total)}</td>}
      <td><span className={`status status-${order.stage.toLowerCase()}`}>{stageLabels[order.stage] || order.stage}</span></td>
      <td className="date-cell">{dateText(order.soldAt)}</td>
      {!compact && <td className="row-actions">{order.stage !== "TAMAMLANDI" && <button className="row-next" onClick={() => void advance(order)} title="Sonraki üretim aşaması">→</button>}{removeOrder && <button className="delete-button" onClick={() => removeOrder(order)} title="Siparişi sil"><Trash2 size={15}/></button>}</td>}
    </tr>)}</tbody>
  </table>{orders.length === 0 && <Empty text="Henüz sipariş bulunmuyor." />}</div>;
}
function ManagerPanel({ settings, busy, save, owner }: { settings: WorkshopSettings; busy: boolean; save: (settings: WorkshopSettings) => void; owner: boolean }) {
  const [stages, setStages] = useState(settings.stages);
  const [categories, setCategories] = useState(settings.categories);
  const [newCategory, setNewCategory] = useState("");
  const moveStage = (index: number, delta: number) => {
    const target = index + delta;
    if (index < 1 || index >= stages.length - 1 || target < 1 || target >= stages.length - 1) return;
    setStages(current => { const next = [...current]; [next[index], next[target]] = [next[target], next[index]]; return next; });
  };
  const addStage = () => setStages(current => [...current.slice(0, -1), { id: `CUSTOM_${crypto.randomUUID().slice(0, 8).toUpperCase()}`, label: "Yeni aşama" }, current[current.length - 1]]);
  const addCategory = () => { const value = newCategory.trim(); if (value && !categories.some(category => category.toLocaleLowerCase("tr-TR") === value.toLocaleLowerCase("tr-TR"))) { setCategories(current => [...current, value]); setNewCategory(""); } };
  return <div className="manager-grid"><section className="panel manager-panel"><div className="panel-head"><div><h2>Üretim aşamaları</h2><p>Sıralamayı değiştirin, ad verin veya yeni adım ekleyin.</p></div><button className="button secondary" onClick={addStage}><Plus size={15}/> Aşama ekle</button></div><div className="setting-list">{stages.map((stage, index) => <div className="setting-row" key={stage.id}><span className="setting-index">{String(index + 1).padStart(2, "0")}</span><input aria-label="Aşama adı" value={stage.label} onChange={event => setStages(current => current.map(item => item.id === stage.id ? { ...item, label: event.target.value } : item))}/>{index > 0 && index < stages.length - 1 && <div className="setting-actions"><button className="icon-button" title="Yukarı taşı" onClick={() => moveStage(index, -1)}><ArrowUp size={15}/></button><button className="icon-button" title="Aşağı taşı" onClick={() => moveStage(index, 1)}><ArrowDown size={15}/></button><button className="icon-button setting-delete" title="Aşamayı kaldır" onClick={() => setStages(current => current.filter(item => item.id !== stage.id))}><Trash2 size={15}/></button></div>}{(index === 0 || index === stages.length - 1) && <span className="fixed-step">Sabit adım</span>}</div>)}</div><p className="settings-note">Siparişlerinizden kaldırılan bir aşamadaki işler önceki aşamaya taşınır.</p></section>
    <section className="panel manager-panel"><div className="panel-head"><div><h2>Ürün kategorileri</h2><p>Ürün eklerken kullanılacak kategoriler.</p></div></div><div className="category-settings">{categories.map(category => <div className="category-setting" key={category}><span>{category}</span><button className="delete-button" title="Kategoriyi kaldır" onClick={() => setCategories(current => current.filter(item => item !== category))}><Trash2 size={15}/></button></div>)}</div><div className="category-add"><input value={newCategory} onChange={event => setNewCategory(event.target.value)} onKeyDown={event => event.key === "Enter" && (event.preventDefault(), addCategory())} placeholder="Yeni kategori adı"/><button className="button secondary" onClick={addCategory}><Plus size={15}/> Ekle</button></div><p className="settings-note">Kaldırılan kategori mevcut ürünlerin sipariş geçmişinde korunur.</p></section>
    {owner && <DrivePanel/>}<div className="settings-save"><button className="button primary" disabled={busy} onClick={() => save({ stages, categories })}>{busy ? "Kaydediliyor…" : "Ayarları kaydet"}</button></div></div>;
}
function DrivePanel() {
  const [status, setStatus] = useState<{ configured: boolean; connected: boolean; email: string | null; folderName: string; lastBackup: { name: string; uploadedAt: string } | null } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { fetch("/api/drive/status", { cache: "no-store" }).then(async response => { const result = await response.json(); if (!response.ok) throw new Error(result.error || "Drive durumu alınamadı."); setStatus(result); }).catch(reason => setError(reason instanceof Error ? reason.message : "Drive durumu alınamadı.")); }, []);
  return <section className="panel drive-panel"><div className="panel-head"><div><h2>Google Drive yedeği</h2><p>Excel çalışma kitabı her gece 00.00’da Drive’a yüklenir.</p></div><div className={`drive-state ${status?.connected ? "is-connected" : ""}`}><i/>{status?.connected ? "Bağlı" : "Bağlı değil"}</div></div>{status?.connected ? <><div className="drive-account"><HardDriveUpload size={19}/> <div><b>{status.email}</b><small>Drive klasörü: {status.folderName}</small></div></div><p className="settings-note">{status.lastBackup ? `Son yedek: ${status.lastBackup.name} · ${new Date(status.lastBackup.uploadedAt).toLocaleString("tr-TR")}` : "Henüz Drive yedeği alınmadı."}</p></> : status?.configured ? <p className="settings-note">Yedeklerin gönderileceği Google hesabını bağlayın.</p> : <p className="settings-note">Önce Google Cloud OAuth Client ID ve Client Secret değerlerini .env dosyasına ekleyin.</p>}{error && <div className="login-error">{error}</div>}{status?.configured && <a className="button primary drive-connect" href="/api/drive/connect">{status.connected ? "Drive bağlantısını yenile" : "Google Drive’ı bağla"}</a>}</section>;
}
function UsersModal({ close }: { close: () => void }) {
  const [users, setUsers] = useState<Array<{ id: string; name: string; email: string; role: "ADMIN" | "USER" }>>([]);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { fetch("/api/auth/users", { cache: "no-store" }).then(async response => { const result = await response.json(); if (!response.ok) throw new Error(result.error || "Kullanıcılar yüklenemedi."); setUsers(result.users); }).catch(reason => setError(reason instanceof Error ? reason.message : "Kullanıcılar yüklenemedi.")); }, []);
  const changeRole = async (id: string, role: "ADMIN" | "USER") => {
    setBusy(true); setError("");
    try { const response = await fetch("/api/auth/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, role }) }); const result = await response.json(); if (!response.ok) throw new Error(result.error || "Rol değiştirilemedi."); setUsers(current => current.map(user => user.id === id ? { ...user, role } : user)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Rol değiştirilemedi."); } finally { setBusy(false); }
  };
  const remove = async (user: { id: string; name: string }) => {
    if (!window.confirm(`${user.name} hesabı silinsin mi?`)) return;
    setBusy(true); setError("");
    try { const response = await fetch(`/api/auth/users?id=${user.id}`, { method: "DELETE" }); const result = await response.json(); if (!response.ok) throw new Error(result.error || "Hesap silinemedi."); setUsers(current => current.filter(item => item.id !== user.id)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Hesap silinemedi."); } finally { setBusy(false); }
  };
  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && close()}><div className="modal users-modal"><div className="modal-head"><div><div className="eyebrow">ANA HESAP</div><h2>Kullanıcı yönetimi</h2></div><button className="icon-button" onClick={close}><X size={18}/></button></div><p className="modal-intro">Yönetici rolünü yalnızca ana hesap değiştirebilir. Ana hesabın rolü bu listede görünmez.</p>{error && <div className="login-error">{error}</div>}<div className="user-list">{users.map(user => <div className="user-row" key={user.id}><div className="user-avatar"><Users size={16}/></div><div className="user-details"><b>{user.name}</b><small>{user.email}</small></div><select aria-label={`${user.name} rolü`} disabled={busy} value={user.role} onChange={event => void changeRole(user.id, event.target.value as "ADMIN" | "USER")}><option value="USER">Kullanıcı</option><option value="ADMIN">Yönetici</option></select><button className="delete-button" title="Hesabı sil" disabled={busy} onClick={() => void remove(user)}><Trash2 size={15}/></button></div>)}{!users.length && !error && <Empty text="Henüz başka kullanıcı eklenmedi."/>}</div></div></div>;
}
function Empty({text}:{text:string}) { return <div className="empty-state"><Package size={21}/>{text}</div>; }
function LoginPanel({ busy, notice, login }: { busy: boolean; notice: string; login: (email: string, password: string) => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  return <main className="login-page"><div className="login-card"><div className="login-brand"><Leaf size={25}/><span>Ağaçkabuğu</span></div><div className="eyebrow">MOBİLYA ATÖLYESİ</div><h1>Atölyenize hoş geldiniz</h1><p>Devam etmek için hesabınızla giriş yapın.</p><form onSubmit={event => { event.preventDefault(); void login(email, password); }}><label>E-posta adresi<input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} placeholder="ornek@agackabugu.com"/></label><label>Parola<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} placeholder="Parolanızı girin"/></label>{notice && <div className="login-error">{notice}</div>}<button className="button primary login-submit" disabled={busy}>{busy ? "Giriş yapılıyor…" : "Giriş yap"}</button></form><div className="login-foot">Hesap oluşturma yalnızca atölye yöneticisi tarafından yapılır.</div></div><div className="login-caption">Ağaçkabuğu · El emeğiyle, özenle.</div></main>;
}
function UserModal({ close, submit, busy, allowAdmin }: { close: () => void; submit: (payload: { name: string; email: string; role: "ADMIN" | "USER" }) => void; busy: boolean; allowAdmin: boolean }) {
  const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [role, setRole] = useState<"ADMIN" | "USER">("USER");
  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && close()}><form className="modal" onSubmit={event => { event.preventDefault(); submit({ name, email, role: allowAdmin ? role : "USER" }); }}><div className="modal-head"><div><div className="eyebrow">ANA YÖNETİCİ İŞLEMİ</div><h2>Yeni kullanıcı ekle</h2></div><button type="button" className="icon-button" onClick={close}><X size={18}/></button></div><p className="modal-intro">Geçici parola e-posta ile iletilir ve ilk girişte değiştirilir.</p><label>Ad soyad<input required minLength={2} value={name} onChange={event => setName(event.target.value)} placeholder="Örn. Deniz Kaya"/></label><label>E-posta adresi<input required type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="deniz@example.com"/></label>{allowAdmin && <label>Hesap rolü<select value={role} onChange={event => setRole(event.target.value as "ADMIN" | "USER")}><option value="USER">Kullanıcı · üretim takibi</option><option value="ADMIN">Yönetici · tüm atölye işlemleri</option></select></label>}<div className="modal-actions"><button type="button" className="button secondary" onClick={close}>Vazgeç</button><button type="submit" className="button primary" disabled={busy}>{busy ? "E-posta gönderiliyor…" : "Kullanıcıyı kaydet"}</button></div></form></div>;
}
function PasswordModal({ required, close, submit, busy }: { required: boolean; close: () => void; submit: (oldPassword: string, newPassword: string) => void; busy: boolean }) {
  const [oldPassword, setOldPassword] = useState(""); const [newPassword, setNewPassword] = useState(""); const [confirm, setConfirm] = useState(""); const [error, setError] = useState("");
  return <div className="modal-backdrop" onMouseDown={event => !required && event.target === event.currentTarget && close()}><form className="modal" onSubmit={event => { event.preventDefault(); if (newPassword !== confirm) { setError("Yeni parolalar eşleşmiyor."); return; } if (newPassword.length < 10) { setError("Yeni parola en az 10 karakter olmalı."); return; } setError(""); submit(oldPassword, newPassword); }}><div className="modal-head"><div><div className="eyebrow">HESAP GÜVENLİĞİ</div><h2>{required ? "Parolanızı yenileyin" : "Parolamı değiştir"}</h2></div>{!required && <button type="button" className="icon-button" onClick={close}><X size={18}/></button>}</div>{required && <p className="modal-intro">Hesabınızı kullanmaya başlamadan önce e-postayla gelen geçici parolanızı değiştirin.</p>}<label>Mevcut parola<input required type="password" autoComplete="current-password" value={oldPassword} onChange={event => setOldPassword(event.target.value)}/></label><label>Yeni parola<input required minLength={10} type="password" autoComplete="new-password" value={newPassword} onChange={event => setNewPassword(event.target.value)} placeholder="En az 10 karakter"/></label><label>Yeni parola (tekrar)<input required minLength={10} type="password" autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)}/></label>{error && <div className="login-error">{error}</div>}<div className="modal-actions">{!required && <button type="button" className="button secondary" onClick={close}>Vazgeç</button>}<button type="submit" className="button primary" disabled={busy}>{busy ? "Güncelleniyor…" : "Parolayı güncelle"}</button></div></form></div>;
}
function Modal({ type, products, categories, close, submit, createProduct, busy }: { type: "product" | "order"; products: Product[]; categories: string[]; close: () => void; submit: (payload: Record<string, unknown>) => Promise<void>; createProduct: (payload: Record<string, unknown>) => Promise<Product>; busy: boolean }) {
  const [form, setForm] = useState({ code: "", name: "", category: categories[0] || "Di?er", price: "", stock: "0", customer: "", productId: products[0]?.id || "", quantity: "1" });
  const [showInlineProduct, setShowInlineProduct] = useState(false);
  const [inlineError, setInlineError] = useState("");
  const set = (key: keyof typeof form, value: string) => setForm(current => ({ ...current, [key]: value }));
  const saveInlineProduct = async () => {
    setInlineError("");
    try {
      const product = await createProduct({ code: form.code, name: form.name, category: form.category, price: Number(form.price), stock: Number(form.stock) });
      set("productId", product.id);
      setShowInlineProduct(false);
      set("code", ""); set("name", ""); set("price", ""); set("stock", "0");
    } catch (error) { setInlineError(error instanceof Error ? error.message : "?r?n eklenemedi."); }
  };
  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && close()}><form className="modal" onSubmit={event => { event.preventDefault(); void submit(type === "product" ? { code: form.code, name: form.name, category: form.category, price: Number(form.price), stock: Number(form.stock) } : { customer: form.customer, productId: form.productId, quantity: Number(form.quantity) }); }}>
    <div className="modal-head"><div><div className="eyebrow">A?A?KABU?U AT?LYES?</div><h2>{type === "product" ? "Yeni ?r?n" : "Yeni sipari?"}</h2></div><button type="button" className="icon-button" onClick={close}><X size={18}/></button></div>
    {type === "product" ? <>
      <label>?r?n ad?<input required value={form.name} onChange={event => set("name", event.target.value)} placeholder="?rn. Me?e yemek masas?"/></label>
      <div className="form-grid"><label>?r?n kodu<input required value={form.code} onChange={event => set("code", event.target.value)} placeholder="MAS-005"/></label><label>Kategori<select value={form.category} onChange={event => set("category", event.target.value)}>{categories.map(category => <option key={category}>{category}</option>)}</select></label></div>
      <div className="form-grid"><label>Birim fiyat (?)<input required type="number" min="0" step="1" value={form.price} onChange={event => set("price", event.target.value)} placeholder="0"/></label><label>Stok miktar?<input required type="number" min="0" step="1" value={form.stock} onChange={event => set("stock", event.target.value)}/></label></div>
    </> : <>
      <label>M??teri ad?<input required value={form.customer} onChange={event => set("customer", event.target.value)} placeholder="Ad soyad"/></label>
      <label>?r?n<select required value={form.productId} onChange={event => set("productId", event.target.value)}><option value="">?r?n se?in</option>{products.map(product => <option key={product.id} value={product.id}>{product.name} ? {money(product.price)}</option>)}</select></label>
      <button type="button" className="inline-add-link" onClick={() => { setShowInlineProduct(open => !open); setInlineError(""); }}><Plus size={14}/> Buradan yeni ?r?n olu?tur</button>
      {showInlineProduct && <div className="inline-product-form"><div className="inline-form-title">Sipari?e eklenecek ?r?n</div><label>?r?n ad?<input value={form.name} onChange={event => set("name", event.target.value)} placeholder="?r?n ad?"/></label><div className="form-grid"><label>?r?n kodu<input value={form.code} onChange={event => set("code", event.target.value)} placeholder="MAS-005"/></label><label>Kategori<select value={form.category} onChange={event => set("category", event.target.value)}>{categories.map(category => <option key={category}>{category}</option>)}</select></label></div><div className="form-grid"><label>Birim fiyat (?)<input type="number" min="0" step="1" value={form.price} onChange={event => set("price", event.target.value)}/></label><label>Ba?lang?? sto?u<input type="number" min="0" step="1" value={form.stock} onChange={event => set("stock", event.target.value)}/></label></div>{inlineError && <div className="login-error">{inlineError}</div>}<button type="button" className="button secondary" disabled={busy || !form.name.trim() || !form.code.trim() || !form.price} onClick={() => void saveInlineProduct()}><Plus size={14}/> ?r?n? olu?tur ve se?</button></div>}
      <label>Sipari? adedi<input required type="number" min="1" step="1" value={form.quantity} onChange={event => set("quantity", event.target.value)}/></label>
    </>}
    <div className="modal-actions"><button type="button" className="button secondary" onClick={close}>Vazge?</button><button type="submit" className="button primary" disabled={busy || (type === "order" && !form.productId)}>{busy ? "Kaydediliyor?" : type === "product" ? "?r?n? kaydet" : "Sipari?i olu?tur"}</button></div>
  </form></div>;
}
